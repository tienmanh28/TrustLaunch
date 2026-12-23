# TrustLaunch v2 demo: milestone 1 evidence

Educational Sepolia demo. Test tokens only.

Contracts deployed for v2:

- V2CoreDeployment: creates the two contracts below in one transaction and records their addresses.
- ProjectRegistry: creates one MilestoneEscrow per project.
- ReviewCoordinator: runs milestone reviews. It creates ReviewerStaking in its constructor.
- CredentialNFT: mints one non-transferable credential to the creator of a completed project.

How to check the addresses:

1. Open the deployment transaction of V2CoreDeployment and read the V2CoreDeployed event.
2. Call registry(), coordinator() and staking() on V2CoreDeployment. They must match the event.
3. Call registry() and token() on ReviewCoordinator, and coordinator() and registry() on CredentialNFT.

Addresses and transaction hashes are in the repository, under contracts/deployments:
https://github.com/tienmanh28/TrustLaunch
