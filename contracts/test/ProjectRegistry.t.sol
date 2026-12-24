// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import {TestBase} from "./TestBase.sol";
import {ProjectRegistry} from "../src/ProjectRegistry.sol";
import {MilestoneEscrow} from "../src/MilestoneEscrow.sol";
import {MockUSDC} from "../src/mocks/MockUSDC.sol";
import {IERC20} from "../src/interfaces/IERC20.sol";

contract LegacyContractReviewer {}

// Models an older Coordinator with valid bindings but no enrollment proof API.
contract OldCoordinatorBinding {
    address public immutable registry;
    address public immutable token;

    constructor(address registry_, address token_) {
        registry = registry_;
        token = token_;
    }
}

// Models a Coordinator that reports the project's review terms but has no enrollment proof API.
contract TermsOnlyCoordinatorBinding {
    address public immutable registry;
    address public immutable token;
    uint256 public constant REVIEW_PERIOD = 2 days;
    uint256 public constant RETRY_PERIOD = 3 days;

    constructor(address registry_, address token_) {
        registry = registry_;
        token = token_;
    }
}

contract ProjectRegistryTest is TestBase {
    uint256 internal constant UNIT = 1e6;
    address internal constant CREATOR = address(0xC0FFEE);
    address internal constant OTHER_CREATOR = address(0xCAFE);
    address internal constant REVIEWER = address(0xBEEF);
    address internal constant CONTRIBUTOR = address(0xA11CE);
    string internal constant FIRST_SLUG = "first-project";
    string internal constant SECOND_SLUG = "second-project";
    bytes32 internal constant METADATA_HASH = keccak256("project-metadata-v1");

    event ProjectCreated(
        bytes32 indexed projectId,
        address indexed creator,
        address indexed escrow,
        bytes32 slugHash,
        bytes32 metadataHash,
        string metadataURI
    );

    MockUSDC internal token;
    ProjectRegistry internal registry;

    function setUp() public {
        token = new MockUSDC(10_000 * UNIT);
        registry = new ProjectRegistry(IERC20(address(token)));
    }

    function testRejectsZeroFundingToken() public {
        try new ProjectRegistry(IERC20(address(0))) {
            revert("registry accepted zero funding token");
        } catch (bytes memory reason) {
            assertRevertReason(reason, abi.encodeWithSelector(ProjectRegistry.ZeroAddress.selector));
        }

        try new ProjectRegistry(IERC20(address(0x1234))) {
            revert("registry accepted codeless funding token");
        } catch (bytes memory reason) {
            assertRevertReason(reason, abi.encodeWithSelector(ProjectRegistry.InvalidFundingToken.selector));
        }
    }

    function testCreatesDiscoverableIndependentProjects() public {
        ProjectRegistry.ProjectInput memory first = _input(FIRST_SLUG);
        ProjectRegistry.ProjectInput memory second = _input(SECOND_SLUG);

        vm.prank(CREATOR);
        (bytes32 firstId, address firstAddress) = registry.createProject(first);
        vm.prank(CREATOR);
        (bytes32 secondId, address secondAddress) = registry.createProject(second);

        assertTrue(firstAddress != secondAddress);
        assertTrue(firstId != secondId);
        assertEq(firstId, registry.projectIdFor(CREATOR, FIRST_SLUG));
        assertEq(secondId, registry.projectIdFor(CREATOR, SECOND_SLUG));
        assertEq(registry.projectCount(), 2);
        assertEq(registry.projectIdAt(0), firstId);
        assertEq(registry.projectIdAt(1), secondId);
        assertEq(registry.projectIdByEscrow(firstAddress), firstId);
        assertEq(registry.projectIdByEscrow(secondAddress), secondId);

        ProjectRegistry.Project memory project = registry.getProject(firstId);
        assertEq(project.creator, CREATOR);
        assertEq(project.escrow, firstAddress);
        assertEq(project.slugHash, keccak256(bytes(FIRST_SLUG)));
        assertEq(project.metadataHash, METADATA_HASH);
        assertTrue(keccak256(bytes(project.metadataURI)) == keccak256(bytes(first.metadataURI)));

        MilestoneEscrow firstEscrow = MilestoneEscrow(firstAddress);
        MilestoneEscrow secondEscrow = MilestoneEscrow(secondAddress);
        assertEq(firstEscrow.creator(), CREATOR);
        assertEq(firstEscrow.reviewer(), REVIEWER);
        assertEq(address(firstEscrow.fundingToken()), address(token));
        assertEq(secondEscrow.creator(), CREATOR);

        assertTrue(token.transfer(CONTRIBUTOR, 100 * UNIT));
        vm.prank(CONTRIBUTOR);
        token.approve(firstAddress, 100 * UNIT);
        vm.prank(CONTRIBUTOR);
        firstEscrow.contribute(100 * UNIT);

        assertEq(firstEscrow.totalContributed(), 100 * UNIT);
        assertEq(secondEscrow.totalContributed(), 0);
        assertEq(token.balanceOf(firstAddress), 100 * UNIT);
        assertEq(token.balanceOf(secondAddress), 0);
    }

    function testSameSlugBelongsToEachCreatorSeparately() public {
        ProjectRegistry.ProjectInput memory input = _input(FIRST_SLUG);
        vm.prank(CREATOR);
        (bytes32 firstId, address firstEscrow) = registry.createProject(input);
        vm.prank(OTHER_CREATOR);
        (bytes32 secondId, address secondEscrow) = registry.createProject(input);

        assertTrue(firstId != secondId);
        assertTrue(firstEscrow != secondEscrow);
        assertEq(registry.getProject(secondId).creator, OTHER_CREATOR);
        assertEq(MilestoneEscrow(secondEscrow).creator(), OTHER_CREATOR);
    }

    function testDuplicateCreatorAndSlugRevertsWithoutChangingRegistry() public {
        ProjectRegistry.ProjectInput memory input = _input(FIRST_SLUG);
        vm.prank(CREATOR);
        registry.createProject(input);

        bytes32 projectId = registry.projectIdFor(CREATOR, FIRST_SLUG);
        input.metadataHash = keccak256("different-metadata");
        vm.expectRevert(abi.encodeWithSelector(ProjectRegistry.DuplicateProject.selector, projectId));
        vm.prank(CREATOR);
        registry.createProject(input);

        assertEq(registry.projectCount(), 1);
    }

    function testInvalidIdentityAndMetadataRevert() public {
        ProjectRegistry.ProjectInput memory input = _input("");
        vm.expectRevert(ProjectRegistry.InvalidSlug.selector);
        registry.createProject(input);

        input = _input("Bad-Slug");
        vm.expectRevert(ProjectRegistry.InvalidSlug.selector);
        registry.createProject(input);

        input = _input("ab");
        vm.expectRevert(ProjectRegistry.InvalidSlug.selector);
        registry.createProject(input);

        input = _input("bad--slug");
        vm.expectRevert(ProjectRegistry.InvalidSlug.selector);
        registry.createProject(input);

        input = _input("-bad-slug");
        vm.expectRevert(ProjectRegistry.InvalidSlug.selector);
        registry.createProject(input);

        input = _input(new string(65));
        vm.expectRevert(ProjectRegistry.InvalidSlug.selector);
        registry.createProject(input);

        input = _input(FIRST_SLUG);
        input.metadataHash = bytes32(0);
        vm.expectRevert(ProjectRegistry.InvalidMetadata.selector);
        registry.createProject(input);

        input = _input(FIRST_SLUG);
        input.metadataURI = "";
        vm.expectRevert(ProjectRegistry.InvalidMetadata.selector);
        registry.createProject(input);

        input = _input(FIRST_SLUG);
        input.metadataURI = new string(257);
        vm.expectRevert(ProjectRegistry.InvalidMetadata.selector);
        registry.createProject(input);

        assertEq(registry.projectCount(), 0);
    }

    function testInvalidEscrowConfigurationRevertsAtomically() public {
        ProjectRegistry.ProjectInput memory input = _input(FIRST_SLUG);
        input.fundingGoal = 0;
        vm.expectRevert(MilestoneEscrow.InvalidFundingConfiguration.selector);
        vm.prank(CREATOR);
        registry.createProject(input);

        assertEq(registry.projectCount(), 0);
        bytes32 projectId = registry.projectIdFor(CREATOR, FIRST_SLUG);
        vm.expectRevert(abi.encodeWithSelector(ProjectRegistry.UnknownProject.selector, projectId));
        registry.getProject(projectId);
    }

    function testCreationEmitsCanonicalDiscoveryEvent() public {
        ProjectRegistry.ProjectInput memory input = _input(FIRST_SLUG);
        bytes32 projectId = registry.projectIdFor(CREATOR, FIRST_SLUG);

        vm.expectEmit(true, true, false, true, address(registry));
        emit ProjectCreated(
            projectId, CREATOR, address(0), keccak256(bytes(FIRST_SLUG)), METADATA_HASH, input.metadataURI
        );
        vm.prank(CREATOR);
        registry.createProject(input);
    }

    function testUnknownProjectAndOutOfBoundsIndexRevert() public {
        bytes32 unknownId = keccak256("unknown-project");
        vm.expectRevert(abi.encodeWithSelector(ProjectRegistry.UnknownProject.selector, unknownId));
        registry.getProject(unknownId);

        vm.expectRevert(abi.encodeWithSelector(ProjectRegistry.InvalidProjectIndex.selector, 0));
        registry.projectIdAt(0);
    }

    function testLegacyEOAActivationNeedsNoEnrollment() public {
        _legacyActivation(REVIEWER);
    }

    function testLegacyContractReviewerWithoutCoordinatorAPIRetainsActivation() public {
        _legacyActivation(address(new LegacyContractReviewer()));
    }

    function _legacyActivation(address reviewerAddress) internal {
        ProjectRegistry.ProjectInput memory input = _input("legacy-activation");
        input.reviewer = reviewerAddress;
        vm.prank(CREATOR);
        (, address deployed) = registry.createProject(input);
        MilestoneEscrow e = MilestoneEscrow(deployed);
        assertEq(e.enrollmentRegistry(), address(0));
        token.approve(deployed, input.fundingGoal);
        e.contribute(input.fundingGoal);
        vm.prank(CONTRIBUTOR);
        e.activateProject();
        assertEq(uint256(e.projectState()), 1);
        assertEq(uint256(e.getMilestone(0).state), 1);
    }

    // v2 rewrite (G2-H1): v1 created the escrow, accepted funds and failed only at activation.
    // v2 fails closed earlier: no terms API -> creation reverts; terms but no enrollment proof ->
    // creation succeeds and contribute reverts before any transfer.
    function testOldCoordinatorWithoutProofFailsClosed() public {
        ProjectRegistry.ProjectInput memory input = _input("old-coordinator");
        input.reviewer = address(new OldCoordinatorBinding(address(registry), address(token)));
        vm.expectRevert(MilestoneEscrow.UnsupportedCoordinatorTerms.selector);
        vm.prank(CREATOR);
        registry.createProject(input);

        input.reviewer = address(new TermsOnlyCoordinatorBinding(address(registry), address(token)));
        vm.prank(CREATOR);
        (, address deployed) = registry.createProject(input);
        MilestoneEscrow e = MilestoneEscrow(deployed);
        assertEq(e.enrollmentRegistry(), address(registry));
        token.approve(deployed, input.fundingGoal);
        vm.expectRevert(MilestoneEscrow.EnrollmentRequired.selector);
        e.contribute(input.fundingGoal);
        assertEq(token.balanceOf(deployed), 0);
        assertEq(uint256(e.projectState()), 0);
    }

    function testCoordinatorWithWrongTokenRejected() public {
        ProjectRegistry.ProjectInput memory input = _input("bad-token-binding");
        input.reviewer = address(new OldCoordinatorBinding(address(registry), address(0xbad)));
        vm.expectRevert(MilestoneEscrow.InvalidCoordinatorBinding.selector);
        vm.prank(CREATOR);
        registry.createProject(input);
    }

    function _input(string memory slug) internal view returns (ProjectRegistry.ProjectInput memory input) {
        MilestoneEscrow.MilestoneInput[] memory milestones = new MilestoneEscrow.MilestoneInput[](2);
        milestones[0] = MilestoneEscrow.MilestoneInput({
            allocation: 400 * UNIT,
            submissionDeadline: uint64(block.timestamp + 30 days),
            criteriaHash: keccak256("first-criteria")
        });
        milestones[1] = MilestoneEscrow.MilestoneInput({
            allocation: 600 * UNIT,
            submissionDeadline: uint64(block.timestamp + 60 days),
            criteriaHash: keccak256("second-criteria")
        });
        input = ProjectRegistry.ProjectInput({
            slug: slug,
            metadataHash: METADATA_HASH,
            metadataURI: "ipfs://trustlaunch-metadata-v1",
            reviewer: REVIEWER,
            fundingGoal: 1_000 * UNIT,
            fundingDeadline: uint64(block.timestamp + 7 days),
            reviewPeriod: uint64(2 days),
            retryPeriod: uint64(3 days),
            milestones: milestones
        });
    }
}
