import React, { createContext, useContext, useState, useEffect } from 'react';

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

const WalletContext = createContext<WalletContextType | undefined>(undefined);

export const WalletProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [wallet, setWallet] = useState<WalletState>(() => {
    // Read from localStorage if available, or default to connected for a rich first-load experience
    const saved = localStorage.getItem('trustlaunch_wallet');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        // fallback
      }
    }
    return {
      isConnected: true, // Connected by default for ease of testing, can disconnect anytime
      address: DEFAULT_ADDRESS,
      network: 'Sepolia',
      isCorrectNetwork: true,
      balanceUSDC: 5000,
      balanceETH: 0.45
    };
  });

  useEffect(() => {
    localStorage.setItem('trustlaunch_wallet', JSON.stringify(wallet));
  }, [wallet]);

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
