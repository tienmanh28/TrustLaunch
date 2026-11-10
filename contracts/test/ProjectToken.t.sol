// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import {TestBase} from "./TestBase.sol";
import {ProjectToken} from "../src/ProjectToken.sol";
import {MilestoneEscrow} from "../src/MilestoneEscrow.sol";
import {MockUSDC} from "../src/mocks/MockUSDC.sol";
import {IERC20 as LegacyIERC20} from "../src/interfaces/IERC20.sol";
import {IERC20Errors} from "@openzeppelin/contracts/interfaces/draft-IERC6093.sol";
import {ERC20Votes} from "@openzeppelin/contracts/token/ERC20/extensions/ERC20Votes.sol";
import {Votes} from "@openzeppelin/contracts/governance/utils/Votes.sol";
import {IVotes} from "@openzeppelin/contracts/governance/utils/IVotes.sol";
import {Nonces} from "@openzeppelin/contracts/utils/Nonces.sol";
import {ShortStrings} from "@openzeppelin/contracts/utils/ShortStrings.sol";

interface ProjectTokenVm {
    struct Log {
        bytes32[] topics;
        bytes data;
        address emitter;
    }

    function roll(uint256 blockNumber) external;
    function getBlockNumber() external view returns (uint256);
    function chainId(uint256 chainId_) external;
    function addr(uint256 fixtureKey) external returns (address);
    function sign(uint256 fixtureKey, bytes32 digest) external returns (uint8, bytes32, bytes32);
    function recordLogs() external;
    function getRecordedLogs() external returns (Log[] memory);
}

contract ProjectTokenHolderFixture {}

contract ProjectTokenTest is TestBase {
    ProjectTokenVm internal constant tokenVm = ProjectTokenVm(address(vm));
    uint256 internal constant SUPPLY = 1_000_000 * 1e18; // Test fixture, not production tokenomics.
    address internal constant ALICE = address(0xA11CE);
    address internal constant BOB = address(0xB0B);
    address internal constant SPENDER = address(0xCAFE);
    address internal constant CREATOR = address(0xC0FFEE);
    address internal constant REVIEWER = address(0xBEEF);
    ProjectToken internal token;

    event Transfer(address indexed from, address indexed to, uint256 value);
    event Approval(address indexed owner, address indexed spender, uint256 value);

    function setUp() public {
        token = new ProjectToken("Fixture Project", "FIX", SUPPLY, ALICE);
    }

    function testConstructorMetadataSupplyAndInitialHolder() public view {
        assertEq(keccak256(bytes(token.name())), keccak256("Fixture Project"));
        assertEq(keccak256(bytes(token.symbol())), keccak256("FIX"));
        assertEq(token.decimals(), 18);
        assertEq(token.totalSupply(), SUPPLY);
        assertEq(token.balanceOf(ALICE), SUPPLY);
        assertEq(token.balanceOf(address(this)), 0);
        assertEq(token.balanceOf(address(token)), 0);
        assertEq(token.allowance(ALICE, SPENDER), 0);
    }

    function testConstructorEmitsExactlyOneMintTransfer() public {
        tokenVm.recordLogs();
        ProjectToken created = new ProjectToken("Mint fixture", "MINT", 123, ALICE);
        ProjectTokenVm.Log[] memory logs = tokenVm.getRecordedLogs();
        uint256 mintEvents;
        for (uint256 i; i < logs.length; ++i) {
            if (
                logs[i].emitter == address(created)
                    && logs[i].topics[0] == keccak256("Transfer(address,address,uint256)")
            ) {
                assertEq(logs[i].topics[1], bytes32(0));
                assertEq(logs[i].topics[2], bytes32(uint256(uint160(ALICE))));
                assertEq(abi.decode(logs[i].data, (uint256)), 123);
                mintEvents++;
            }
        }
        assertEq(mintEvents, 1);
    }

    function testThirtyOneByteNameAndLongSymbolAreAllowed() public {
        string memory name_ = "1234567890123456789012345678901";
        string memory symbol_ = "a-symbol-longer-than-thirty-one-bytes";
        ProjectToken subject = new ProjectToken(name_, symbol_, 1, ALICE);
        assertEq(keccak256(bytes(subject.name())), keccak256(bytes(name_)));
        assertEq(keccak256(bytes(subject.symbol())), keccak256(bytes(symbol_)));
    }

    function testNameAboveDomainByteLimitReverts() public {
        string memory name_ = "12345678901234567890123456789012";
        vm.expectRevert(abi.encodeWithSelector(ShortStrings.StringTooLong.selector, name_));
        new ProjectToken(name_, "BAD", 1, ALICE);
    }

    function testZeroHolderReverts() public {
        vm.expectRevert(abi.encodeWithSelector(IERC20Errors.ERC20InvalidReceiver.selector, address(0)));
        new ProjectToken("Invalid", "BAD", SUPPLY, address(0));
    }

    function testZeroSupplyIsAllowedButZeroHolderStillReverts() public {
        ProjectToken empty = new ProjectToken("Empty fixture", "ZERO", 0, ALICE);
        assertEq(empty.totalSupply(), 0);
        assertEq(empty.balanceOf(ALICE), 0);
        vm.prank(ALICE);
        assertTrue(empty.transfer(BOB, 0));
        vm.expectRevert(abi.encodeWithSelector(IERC20Errors.ERC20InvalidReceiver.selector, address(0)));
        new ProjectToken("Invalid", "BAD", 0, address(0));
    }

    function testMaximumCheckpointCompatibleSupply() public {
        ProjectToken maximum = new ProjectToken("Maximum fixture", "MAX", type(uint208).max, ALICE);
        assertEq(maximum.totalSupply(), type(uint208).max);
        assertEq(maximum.balanceOf(ALICE), type(uint208).max);
    }

    function testSupplyAboveCheckpointLimitReverts() public {
        uint256 invalid = uint256(type(uint208).max) + 1;
        vm.expectRevert(abi.encodeWithSelector(ERC20Votes.ERC20ExceededSafeSupply.selector, invalid, type(uint208).max));
        new ProjectToken("Too large", "BAD", invalid, ALICE);
    }

    function testTransferAndEvent() public {
        vm.expectEmit(true, true, false, true, address(token));
        emit Transfer(ALICE, BOB, 42);
        vm.prank(ALICE);
        assertTrue(token.transfer(BOB, 42));
        assertEq(token.balanceOf(ALICE), SUPPLY - 42);
        assertEq(token.balanceOf(BOB), 42);
        assertEq(token.totalSupply(), SUPPLY);
    }

    function testZeroAndSelfTransferConserveSupply() public {
        vm.prank(ALICE);
        assertTrue(token.transfer(BOB, 0));
        vm.prank(ALICE);
        assertTrue(token.transfer(ALICE, SUPPLY));
        assertEq(token.balanceOf(ALICE), SUPPLY);
        assertEq(token.balanceOf(BOB), 0);
        assertEq(token.totalSupply(), SUPPLY);
    }

    function testTransferToZeroReverts() public {
        vm.expectRevert(abi.encodeWithSelector(IERC20Errors.ERC20InvalidReceiver.selector, address(0)));
        vm.prank(ALICE);
        token.transfer(address(0), 1);
        assertEq(token.totalSupply(), SUPPLY);
    }

    function testInsufficientBalanceRevertsWithoutMutation() public {
        vm.expectRevert(abi.encodeWithSelector(IERC20Errors.ERC20InsufficientBalance.selector, BOB, 0, 1));
        vm.prank(BOB);
        token.transfer(ALICE, 1);
        assertEq(token.balanceOf(ALICE), SUPPLY);
        assertEq(token.totalSupply(), SUPPLY);
    }

    function testApproveEmitsAndReplacesAllowance() public {
        vm.expectEmit(true, true, false, true, address(token));
        emit Approval(ALICE, SPENDER, 100);
        vm.prank(ALICE);
        assertTrue(token.approve(SPENDER, 100));
        vm.prank(ALICE);
        assertTrue(token.approve(SPENDER, 7));
        assertEq(token.allowance(ALICE, SPENDER), 7);
        vm.prank(ALICE);
        assertTrue(token.approve(SPENDER, 0));
        assertEq(token.allowance(ALICE, SPENDER), 0);
    }

    function testApproveZeroSpenderReverts() public {
        vm.expectRevert(abi.encodeWithSelector(IERC20Errors.ERC20InvalidSpender.selector, address(0)));
        vm.prank(ALICE);
        token.approve(address(0), 100);
    }

    function testTransferFromConsumesExactAllowance() public {
        vm.prank(ALICE);
        token.approve(SPENDER, 100);
        vm.expectEmit(true, true, false, true, address(token));
        emit Transfer(ALICE, BOB, 40);
        vm.prank(SPENDER);
        assertTrue(token.transferFrom(ALICE, BOB, 40));
        assertEq(token.allowance(ALICE, SPENDER), 60);
        assertEq(token.balanceOf(ALICE), SUPPLY - 40);
        assertEq(token.balanceOf(BOB), 40);
    }

    function testInfiniteAllowanceIsNotReduced() public {
        vm.prank(ALICE);
        token.approve(SPENDER, type(uint256).max);
        vm.prank(SPENDER);
        token.transferFrom(ALICE, BOB, 1);
        assertEq(token.allowance(ALICE, SPENDER), type(uint256).max);
    }

    function testInsufficientAllowanceRevertsWithoutMutation() public {
        vm.prank(ALICE);
        token.approve(SPENDER, 9);
        vm.expectRevert(abi.encodeWithSelector(IERC20Errors.ERC20InsufficientAllowance.selector, SPENDER, 9, 10));
        vm.prank(SPENDER);
        token.transferFrom(ALICE, BOB, 10);
        assertEq(token.allowance(ALICE, SPENDER), 9);
        assertEq(token.balanceOf(ALICE), SUPPLY);
        assertEq(token.balanceOf(BOB), 0);
    }

    function testTransferFromFailureRollsBackAllowance() public {
        vm.prank(BOB);
        token.approve(SPENDER, 10);
        vm.expectRevert(abi.encodeWithSelector(IERC20Errors.ERC20InsufficientBalance.selector, BOB, 0, 10));
        vm.prank(SPENDER);
        token.transferFrom(BOB, ALICE, 10);
        assertEq(token.allowance(BOB, SPENDER), 10);
    }

    function testNoExternalMintBurnOrAdministrativeTransfer() public {
        address[3] memory callers = [address(this), ALICE, SPENDER];
        for (uint256 i; i < callers.length; ++i) {
            vm.prank(callers[i]);
            (bool minted,) = address(token).call(abi.encodeWithSignature("mint(address,uint256)", BOB, 100));
            assertTrue(!minted);
            vm.prank(callers[i]);
            (bool burned,) = address(token).call(abi.encodeWithSignature("burn(uint256)", 100));
            assertTrue(!burned);
            vm.prank(callers[i]);
            (bool confiscated,) =
                address(token).call(abi.encodeWithSignature("seize(address,address,uint256)", ALICE, BOB, 100));
            assertTrue(!confiscated);
        }
        assertEq(token.totalSupply(), SUPPLY);
        assertEq(token.balanceOf(ALICE), SUPPLY);
        assertEq(token.balanceOf(BOB), 0);
    }

    function testContractHolderSupportsStandardCustodyTransfers() public {
        ProjectTokenHolderFixture holder = new ProjectTokenHolderFixture();
        ProjectToken held = new ProjectToken("Custody fixture", "HELD", 100, address(holder));
        assertEq(held.balanceOf(address(holder)), 100);
        vm.prank(address(holder));
        assertTrue(LegacyIERC20(address(held)).transfer(ALICE, 25));
        assertEq(held.balanceOf(address(holder)), 75);
        assertEq(held.balanceOf(ALICE), 25);
    }

    function testNoAutomaticDelegationOrGovernanceAuthority() public view {
        assertEq(token.delegates(ALICE), address(0));
        assertEq(token.getVotes(ALICE), 0);
        assertEq(token.clock(), block.number);
        assertEq(keccak256(bytes(token.CLOCK_MODE())), keccak256("mode=blocknumber&from=default"));
    }

    function testDelegationAndTransfersPreserveHistoricalVotes() public {
        vm.prank(ALICE);
        token.delegate(ALICE);
        uint256 snapshot = tokenVm.getBlockNumber();
        tokenVm.roll(snapshot + 1);
        vm.prank(ALICE);
        token.transfer(BOB, 42);
        vm.prank(BOB);
        token.delegate(BOB);
        assertEq(token.getPastVotes(ALICE, snapshot), SUPPLY);
        assertEq(token.getPastVotes(BOB, snapshot), 0);
        assertEq(token.getVotes(ALICE), SUPPLY - 42);
        assertEq(token.getVotes(BOB), 42);
        assertEq(token.getPastTotalSupply(snapshot), SUPPLY);
        vm.prank(ALICE);
        token.delegate(address(0));
        assertEq(token.getVotes(ALICE), 0);
        assertEq(token.balanceOf(ALICE), SUPPLY - 42);
    }

    function testCurrentBlockVoteLookupReverts() public {
        vm.expectRevert(abi.encodeWithSelector(Votes.ERC5805FutureLookup.selector, block.number, uint48(block.number)));
        token.getPastVotes(ALICE, block.number);
    }

    function testSignatureDelegationAndReplayProtection() public {
        // Synthetic Foundry-only key: no environment, real wallet, transaction signing or RPC.
        uint256 fixtureKey = 1;
        address signer = tokenVm.addr(fixtureKey);
        vm.prank(ALICE);
        token.transfer(signer, 100);
        uint256 expiry = block.timestamp + 1 days;
        (uint8 v, bytes32 r, bytes32 s) =
            tokenVm.sign(fixtureKey, _delegationDigest(token, BOB, 0, expiry, block.chainid));
        token.delegateBySig(BOB, 0, expiry, v, r, s);
        assertEq(token.delegates(signer), BOB);
        assertEq(token.getVotes(BOB), 100);
        assertEq(token.nonces(signer), 1);
        vm.expectRevert(abi.encodeWithSelector(Nonces.InvalidAccountNonce.selector, signer, 1));
        token.delegateBySig(BOB, 0, expiry, v, r, s);
    }

    function testExpiredSignatureReverts() public {
        vm.warp(100);
        vm.expectRevert(abi.encodeWithSelector(IVotes.VotesExpiredSignature.selector, 99));
        token.delegateBySig(BOB, 0, 99, 27, bytes32(0), bytes32(0));
    }

    function testSignatureCannotDelegateOriginalSignerOnAnotherContractOrChain() public {
        uint256 fixtureKey = 1;
        address signer = tokenVm.addr(fixtureKey);
        vm.prank(ALICE);
        token.transfer(signer, 100);
        ProjectToken other = new ProjectToken("Fixture Project", "FIX", 100, signer);
        uint256 expiry = block.timestamp + 1 days;
        (uint8 v, bytes32 r, bytes32 s) =
            tokenVm.sign(fixtureKey, _delegationDigest(token, BOB, 0, expiry, block.chainid));
        other.delegateBySig(BOB, 0, expiry, v, r, s);
        assertEq(other.delegates(signer), address(0));
        assertEq(other.nonces(signer), 0);
        assertEq(other.getVotes(BOB), 0);
        tokenVm.chainId(block.chainid + 1);
        token.delegateBySig(BOB, 0, expiry, v, r, s);
        assertEq(token.delegates(signer), address(0));
        assertEq(token.nonces(signer), 0);
        assertEq(token.getVotes(BOB), 0);
    }

    function testExistingFundingCustodyAndPermissionsStayIndependent() public {
        uint256 goal = 1_000 * 1e6;
        MockUSDC funding = new MockUSDC(goal);
        MilestoneEscrow.MilestoneInput[] memory milestones = new MilestoneEscrow.MilestoneInput[](1);
        milestones[0] = MilestoneEscrow.MilestoneInput(goal, uint64(block.timestamp + 30 days), keccak256("legacy"));
        MilestoneEscrow escrow = new MilestoneEscrow(
            LegacyIERC20(address(funding)),
            CREATOR,
            REVIEWER,
            goal,
            uint64(block.timestamp + 1 days),
            1 days,
            1 days,
            milestones
        );
        funding.transfer(ALICE, goal);
        vm.prank(ALICE);
        funding.approve(address(escrow), goal);
        vm.prank(ALICE);
        escrow.contribute(goal);
        vm.prank(ALICE);
        token.transfer(BOB, 100);
        vm.prank(BOB);
        token.delegate(BOB);
        vm.expectRevert(MilestoneEscrow.Unauthorized.selector);
        vm.prank(BOB);
        escrow.withdrawReleasedFunds();
        assertEq(address(escrow.fundingToken()), address(funding));
        assertEq(funding.balanceOf(address(escrow)), goal);
        assertEq(escrow.totalContributed(), goal);
        assertEq(escrow.contributions(ALICE), goal);
        assertEq(escrow.creator(), CREATOR);
        assertEq(escrow.reviewer(), REVIEWER);
        assertEq(escrow.totalCreatorWithdrawn(), 0);
        assertEq(token.balanceOf(address(escrow)), 0);
    }

    function testFuzzTransferAmountsAndSupplyConservation(uint208 supply, uint256 rawAmount) public {
        ProjectToken subject = new ProjectToken("Fuzz fixture", "FUZZ", supply, ALICE);
        uint256 amount = rawAmount % (uint256(supply) + 1);
        vm.prank(ALICE);
        subject.transfer(BOB, amount);
        assertEq(subject.balanceOf(ALICE), uint256(supply) - amount);
        assertEq(subject.balanceOf(BOB), amount);
        assertEq(subject.balanceOf(ALICE) + subject.balanceOf(BOB), supply);
        assertEq(subject.totalSupply(), supply);
    }

    function testFuzzTransferFromAndAllowance(uint256 rawAmount, uint256 rawAllowance) public {
        uint256 amount = rawAmount % (SUPPLY + 1);
        uint256 allowance_ = amount + rawAllowance % (SUPPLY - amount + 1);
        vm.prank(ALICE);
        token.approve(SPENDER, allowance_);
        vm.prank(SPENDER);
        token.transferFrom(ALICE, BOB, amount);
        assertEq(token.allowance(ALICE, SPENDER), allowance_ - amount);
        assertEq(token.balanceOf(ALICE) + token.balanceOf(BOB), SUPPLY);
        assertEq(token.totalSupply(), SUPPLY);
    }

    function testFuzzDelegatedTransfersConserveVotes(uint256 rawAmount) public {
        uint256 amount = rawAmount % (SUPPLY + 1);
        vm.prank(ALICE);
        token.delegate(ALICE);
        vm.prank(BOB);
        token.delegate(BOB);
        vm.prank(ALICE);
        token.transfer(BOB, amount);
        assertEq(token.getVotes(ALICE), SUPPLY - amount);
        assertEq(token.getVotes(BOB), amount);
        assertEq(token.getVotes(ALICE) + token.getVotes(BOB), SUPPLY);
        assertEq(token.totalSupply(), SUPPLY);
    }

    function _delegationDigest(ProjectToken subject, address delegatee, uint256 nonce, uint256 expiry, uint256 chainId_)
        internal
        view
        returns (bytes32)
    {
        bytes32 domain = keccak256(
            abi.encode(
                keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"),
                keccak256(bytes(subject.name())),
                keccak256("1"),
                chainId_,
                address(subject)
            )
        );
        bytes32 delegation = keccak256(
            abi.encode(
                keccak256("Delegation(address delegatee,uint256 nonce,uint256 expiry)"), delegatee, nonce, expiry
            )
        );
        return keccak256(abi.encodePacked(hex"1901", domain, delegation));
    }
}
