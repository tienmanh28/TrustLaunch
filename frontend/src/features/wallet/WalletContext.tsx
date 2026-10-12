import React, { createContext, useContext } from 'react';

import {useSafePersistedState} from '../persistence/useSafePersistedState';
import {hasShape, isBoolean, isFiniteNumber, isString, type PersistenceIssue} from '../persistence/safePersistence';

export interface WalletState {
  isConnected: boolean;
  address: string;
  network: string;
  isCorrectNetwork: boolean; // Sepolia is required
  balanceUSDC: number;
  balanceETH: number;
}

interface WalletContextType {
  wallet: WalletState;
  persistenceIssues: PersistenceIssue[];
  connectWallet: () => void;
  disconnectWallet: () => void;
  switchNetwork: (network: string) => void;
  claimFaucetUSDC: (amount?: number) => void;
  deductUSDC: (amount: number) => boolean;
  refundUSDC: (amount: number) => void;
  addUSDC: (amount: number) => void;
  toggleNetworkDemo: () => void;
}

const DEFAULT_ADDRESS = '0x19D4e2b82C317187c3e5C0b784E07b87e24820A7';

export const isPersistedWallet = (value: unknown): value is WalletState => hasShape(value, {
  isConnected: isBoolean, address: isString, network: isString, isCorrectNetwork: isBoolean,
  balanceUSDC: isFiniteNumber, balanceETH: isFiniteNumber,
});

const WalletContext = createContext<WalletContextType | undefined>(undefined);

export const WalletProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [wallet, setWallet, persistenceIssue] = useSafePersistedState('trustlaunch_wallet',
    isPersistedWallet, () => ({
      isConnected: true,
      address: DEFAULT_ADDRESS,
      network: 'Sepolia',
      isCorrectNetwork: true,
      balanceUSDC: 5000,
      balanceETH: 0.45,
    }));

  const connectWallet = () => {
    setWallet(prev => ({
      ...prev,
      isConnected: true,
      address: DEFAULT_ADDRESS,
      network: 'Sepolia',
      isCorrectNetwork: true
    }));
  };

  const disconnectWallet = () => {
    setWallet(prev => ({
      ...prev,
      isConnected: false
    }));
  };

  const switchNetwork = (network: string) => {
    const isSepolia = network.toLowerCase() === 'sepolia';
    setWallet(prev => ({
      ...prev,
      network,
      isCorrectNetwork: isSepolia
    }));
  };

  const toggleNetworkDemo = () => {
    setWallet(prev => {
      const nextIsSepolia = !prev.isCorrectNetwork;
      return {
        ...prev,
        network: nextIsSepolia ? 'Sepolia' : 'Ethereum Mainnet',
        isCorrectNetwork: nextIsSepolia
      };
    });
  };

  const claimFaucetUSDC = (amount = 1000) => {
    setWallet(prev => ({
      ...prev,
      balanceUSDC: prev.balanceUSDC + amount
    }));
  };

  const deductUSDC = (amount: number): boolean => {
    if (wallet.balanceUSDC < amount) return false;
    setWallet(prev => ({
      ...prev,
      balanceUSDC: Math.max(0, prev.balanceUSDC - amount)
    }));
    return true;
  };

  const refundUSDC = (amount: number) => {
    setWallet(prev => ({
      ...prev,
      balanceUSDC: prev.balanceUSDC + amount
    }));
  };

  return (
    <WalletContext.Provider
      value={{
        wallet,
        persistenceIssues: persistenceIssue ? [persistenceIssue] : [],
        connectWallet,
        disconnectWallet,
        switchNetwork,
        claimFaucetUSDC,
        deductUSDC,
        refundUSDC,
        addUSDC: refundUSDC,
        toggleNetworkDemo
      }}
    >
      {children}
    </WalletContext.Provider>
  );
};

export const useWallet = () => {
  const context = useContext(WalletContext);
  if (!context) {
    throw new Error('useWallet must be used within a WalletProvider');
  }
  return context;
};

// Optional metadata reader keeps standalone layouts independent of mock providers.
export const useWalletPersistenceIssues = () => useContext(WalletContext)?.persistenceIssues ?? [];
