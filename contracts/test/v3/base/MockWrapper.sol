// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

interface IConsumer {
    function rawFulfillRandomWords(uint256 requestId, uint256[] calldata words) external;
}

/// @notice Stand-in for the Chainlink VRF v2.5 wrapper. It only knows how to be paid, to be broken and to answer late.
/// @dev Like the real one it charges for gas: the price is tx.gasprice times a fixed amount, so the same request costs
/// more in a transaction with a higher gas price, and a disabled wrapper refuses to quote a price at all. The real
/// wrapper on Sepolia comes to 532,739 gas for our request. 500,000 makes it 0.0005 ETH at the 1 gwei that
/// V3Base sets.
contract MockWrapper {
    uint256 public gasUnits = 500_000;
    bool public broken;
    uint256 public lastRequestId;
    mapping(uint256 id => address consumer) public consumerOf;
    mapping(uint256 id => uint32 gasLimit) public gasLimitOf;
    uint32 public lastWords;
    uint16 public lastConfirmations;
    bytes public lastExtraArgs;

    error Broken();

    modifier whenWorking() {
        if (broken) revert Broken();
        _;
    }

    function setGasUnits(uint256 value) external {
        gasUnits = value;
    }

    function setBroken(bool value) external {
        broken = value;
    }

    function link() external pure returns (address) {
        return address(0x779877A7B0D9E8603169DdbD7836e478b4624789);
    }

    function calculateRequestPriceNative(uint32, uint32) external view whenWorking returns (uint256) {
        return tx.gasprice * gasUnits;
    }

    function estimateRequestPriceNative(uint32, uint32, uint256 gasPriceWei)
        external
        view
        whenWorking
        returns (uint256)
    {
        return gasPriceWei * gasUnits;
    }

    function requestRandomWordsInNative(uint32 gasLimit, uint16 confirmations, uint32 words, bytes calldata extraArgs)
        external
        payable
        whenWorking
        returns (uint256 id)
    {
        require(msg.value >= tx.gasprice * gasUnits, "wrapper: fee too low");
        id = ++lastRequestId;
        consumerOf[id] = msg.sender;
        gasLimitOf[id] = gasLimit;
        lastWords = words;
        lastConfirmations = confirmations;
        lastExtraArgs = extraArgs;
    }

    /// @dev Like the real wrapper: the callback gets the requested gas, and its failure does not revert.
    function fulfill(uint256 id, uint256 word) external returns (bool ok) {
        uint256[] memory words = new uint256[](1);
        words[0] = word;
        (ok,) = consumerOf[id].call{gas: gasLimitOf[id]}(abi.encodeCall(IConsumer.rawFulfillRandomWords, (id, words)));
    }
}
