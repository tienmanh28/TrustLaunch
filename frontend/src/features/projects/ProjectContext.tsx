import React, { createContext, useContext, useState, useEffect } from 'react';
import { Project, Milestone, ProjectActivityEvent, UserVoteRecord, UserRefundRecord } from '../../types';
import { MOCK_PROJECTS } from '../../mocks/projects';
import { MOCK_USER_VOTES, MOCK_USER_REFUNDS } from '../../mocks/user';
import { MOCK_GLOBAL_ACTIVITIES, GlobalActivityItem } from '../../mocks/activity';

interface ProjectContextType {
  projects: Project[];
  getProjectById: (id: string) => Project | undefined;
  contributeToProject: (projectId: string, amount: number, contributorAddress: string) => { success: boolean; txHash: string };
  voteMilestone: (projectId: string, milestoneId: string, choice: 'APPROVE' | 'REJECT', voterAddress: string, weightUSDC: number) => { success: boolean; txHash: string };
  submitMilestoneProof: (projectId: string, milestoneId: string, summary: string, deliverables: { label: string; url: string }[], notes?: string) => { success: boolean; txHash: string };
  openMilestoneVoting: (projectId: string, milestoneId: string) => { success: boolean; txHash: string };
  releaseMilestoneFunds: (projectId: string, milestoneId: string) => { success: boolean; txHash: string };
  terminateProject: (projectId: string, reason: string) => { success: boolean; txHash: string };
  claimRefund: (projectId: string, userAddress: string) => { success: boolean; amount: number; txHash: string };
  createProject: (newProject: Omit<Project, 'id' | 'contractAddress' | 'totalRaisedUSDC' | 'totalReleasedUSDC' | 'escrowBalanceUSDC' | 'contributorsCount' | 'daysRemaining' | 'documents' | 'activities'>) => { id: string; txHash: string };
  
  userVotes: UserVoteRecord[];
  userRefunds: UserRefundRecord[];
  globalActivities: GlobalActivityItem[];
}

const ProjectContext = createContext<ProjectContextType | undefined>(undefined);

export const ProjectProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [projects, setProjects] = useState<Project[]>(() => {
    const saved = localStorage.getItem('trustlaunch_projects');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        // fallback
      }
    }
    return MOCK_PROJECTS;
  });

  const [userVotes, setUserVotes] = useState<UserVoteRecord[]>(() => {
    const saved = localStorage.getItem('trustlaunch_votes');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        // fallback
      }
    }
    return MOCK_USER_VOTES;
  });

  const [userRefunds, setUserRefunds] = useState<UserRefundRecord[]>(() => {
    const saved = localStorage.getItem('trustlaunch_refunds');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        // fallback
      }
    }
    return MOCK_USER_REFUNDS;
  });

  const [globalActivities, setGlobalActivities] = useState<GlobalActivityItem[]>(() => {
    const saved = localStorage.getItem('trustlaunch_activities');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        // fallback
      }
    }
    return MOCK_GLOBAL_ACTIVITIES;
  });

  useEffect(() => {
    localStorage.setItem('trustlaunch_projects', JSON.stringify(projects));
  }, [projects]);

  useEffect(() => {
    localStorage.setItem('trustlaunch_votes', JSON.stringify(userVotes));
  }, [userVotes]);

  useEffect(() => {
    localStorage.setItem('trustlaunch_refunds', JSON.stringify(userRefunds));
  }, [userRefunds]);

  useEffect(() => {
    localStorage.setItem('trustlaunch_activities', JSON.stringify(globalActivities));
  }, [globalActivities]);

  const getProjectById = (id: string) => {
    return projects.find(p => p.id === id);
  };

  const generateTxHash = () => {
    const hex = '0123456789abcdef';
    let res = '0x';
    for (let i = 0; i < 64; i++) {
      res += hex[Math.floor(Math.random() * 16)];
    }
    return res;
  };

  const contributeToProject = (projectId: string, amount: number, contributorAddress: string) => {
    const txHash = generateTxHash();
    setProjects(prev => prev.map(proj => {
      if (proj.id !== projectId) return proj;
      const newTotal = proj.totalRaisedUSDC + amount;
      const newEscrow = proj.escrowBalanceUSDC + amount;
      const newContributors = proj.contributorsCount + (proj.userContributionUSDC ? 0 : 1);
      const updatedUserContribution = (proj.userContributionUSDC || 0) + amount;
      
      const newActivity: ProjectActivityEvent = {
        id: `act-${Date.now()}`,
        type: 'CONTRIBUTION_RECEIVED',
        titleVi: `Đóng góp mới: ${amount} Mock USDC`,
        description: `Ví ${contributorAddress.slice(0, 6)}...${contributorAddress.slice(-4)} đã góp ${amount} Mock USDC vào escrow.`,
        timestamp: 'Vừa xong',
        txHash,
        actorAddress: contributorAddress,
        amountUSDC: amount,
        status: 'CONFIRMED'
      };

      return {
        ...proj,
        totalRaisedUSDC: newTotal,
        escrowBalanceUSDC: newEscrow,
        contributorsCount: newContributors,
        userContributionUSDC: updatedUserContribution,
        activities: [newActivity, ...(proj.activities || [])]
      };
    }));

    // Add to global activities
    const target = projects.find(p => p.id === projectId);
    setGlobalActivities(prev => [{
      id: `g-${Date.now()}`,
      projectId,
      projectTitle: target?.title || 'Dự án',
      type: 'CONTRIBUTION_RECEIVED',
      titleVi: 'Đóng góp vốn mới',
      description: `Góp ${amount} Mock USDC vào hợp đồng Escrow.`,
      timestamp: 'Vừa xong',
      txHash,
      actorAddress: contributorAddress,
      amountUSDC: amount,
      status: 'CONFIRMED'
    }, ...prev]);

    return { success: true, txHash };
  };

  const voteMilestone = (projectId: string, milestoneId: string, choice: 'APPROVE' | 'REJECT', voterAddress: string, weightUSDC: number) => {
    const txHash = generateTxHash();
    const previousVote = userVotes.find(vote => vote.projectId === projectId && vote.milestoneId === milestoneId);
    
    setProjects(prev => prev.map(proj => {
      if (proj.id !== projectId) return proj;
      return {
        ...proj,
        milestones: proj.milestones.map(ms => {
          if (ms.id !== milestoneId) return ms;
          const currentVoting = ms.voting || {
            votesFor: 0,
            votesAgainst: 0,
            totalVoters: 0,
            quorumPercentage: 0,
            endsAt: '2026-10-01'
          };
          
          return {
            ...ms,
            voting: {
              ...currentVoting,
              votesFor: Math.max(0, currentVoting.votesFor
                - (previousVote?.choice === 'APPROVE' ? previousVote.votingWeightUSDC : 0)
                + (choice === 'APPROVE' ? weightUSDC : 0)),
              votesAgainst: Math.max(0, currentVoting.votesAgainst
                - (previousVote?.choice === 'REJECT' ? previousVote.votingWeightUSDC : 0)
                + (choice === 'REJECT' ? weightUSDC : 0)),
              totalVoters: currentVoting.totalVoters + (previousVote ? 0 : 1),
              userVoted: choice === 'APPROVE' ? 'FOR' : 'AGAINST'
            }
          };
        })
      };
    }));

    const proj = projects.find(p => p.id === projectId);
    const ms = proj?.milestones.find(m => m.id === milestoneId);

    setUserVotes(prev => [{
      projectId,
      projectTitle: proj?.title || 'Dự án',
      milestoneId,
      milestoneTitle: ms?.title || 'Cột mốc',
      choice,
      votingWeightUSDC: weightUSDC,
      timestamp: new Date().toLocaleString('vi-VN'),
      txHash,
      status: 'ACTIVE'
    }, ...prev.filter(vote => !(vote.projectId === projectId && vote.milestoneId === milestoneId))]);

    setGlobalActivities(prev => [{
      id: `g-${Date.now()}`,
      projectId,
      projectTitle: proj?.title || 'Dự án',
      type: 'VOTE_CAST',
      titleVi: choice === 'APPROVE' ? 'Bỏ phiếu ĐỒNG Ý' : 'Bỏ phiếu TỪ CHỐI',
      description: `Bỏ phiếu với quyền trọng ${weightUSDC} Mock USDC cho ${ms?.title.slice(0, 30)}...`,
      timestamp: 'Vừa xong',
      txHash,
      actorAddress: voterAddress,
      amountUSDC: weightUSDC,
      status: 'CONFIRMED'
    }, ...prev]);

    return { success: true, txHash };
  };

  const submitMilestoneProof = (projectId: string, milestoneId: string, summary: string, deliverables: { label: string; url: string }[], notes?: string) => {
    const txHash = generateTxHash();
    setProjects(prev => prev.map(proj => {
      if (proj.id !== projectId) return proj;
      return {
        ...proj,
        milestones: proj.milestones.map(ms => {
          if (ms.id !== milestoneId) return ms;
          return {
            ...ms,
            proof: {
              summary,
              deliverables,
              submittedAt: new Date().toISOString().split('T')[0],
              notes
            }
          };
        })
      };
    }));
    return { success: true, txHash };
  };

  const openMilestoneVoting = (projectId: string, milestoneId: string) => {
    const txHash = generateTxHash();
    setProjects(prev => prev.map(proj => {
      if (proj.id !== projectId) return proj;
      return {
        ...proj,
        status: 'VOTING',
        milestones: proj.milestones.map(ms => {
          if (ms.id !== milestoneId) return ms;
          return {
            ...ms,
            status: 'VOTING',
            voting: {
              votesFor: 0,
              votesAgainst: 0,
              totalVoters: 0,
              quorumPercentage: 0,
              endsAt: new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0]
            }
          };
        })
      };
    }));
    return { success: true, txHash };
  };

  const releaseMilestoneFunds = (projectId: string, milestoneId: string) => {
    const txHash = generateTxHash();
    setProjects(prev => prev.map(proj => {
      if (proj.id !== projectId) return proj;
      const targetMs = proj.milestones.find(m => m.id === milestoneId);
      const amount = targetMs ? Math.min(targetMs.amountUSDC, proj.escrowBalanceUSDC) : 0;
      
      const newEscrow = Math.max(0, proj.escrowBalanceUSDC - amount);
      const newReleased = proj.totalReleasedUSDC + amount;
      
      const updatedMilestones = proj.milestones.map(ms => {
        if (ms.id !== milestoneId) return ms;
        return {
          ...ms,
          status: 'RELEASED' as const,
          releaseTxHash: txHash,
          releasedAt: new Date().toISOString().split('T')[0]
        };
      });

      const allReleased = updatedMilestones.every(m => m.status === 'RELEASED');

      return {
        ...proj,
        status: allReleased ? ('COMPLETED' as const) : ('IN_PROGRESS' as const),
        escrowBalanceUSDC: newEscrow,
        totalReleasedUSDC: newReleased,
        milestones: updatedMilestones
      };
    }));

    const proj = projects.find(p => p.id === projectId);
    setGlobalActivities(prev => [{
      id: `g-${Date.now()}`,
      projectId,
      projectTitle: proj?.title || 'Dự án',
      type: 'FUNDS_RELEASED',
      titleVi: 'Giải ngân cột mốc',
      description: `Smart contract giải ngân thành công cho cột mốc.`,
      timestamp: 'Vừa xong',
      txHash,
      actorAddress: proj?.founderAddress || '0x000',
      status: 'CONFIRMED'
    }, ...prev]);

    return { success: true, txHash };
  };

  const terminateProject = (projectId: string, reason: string) => {
    const txHash = generateTxHash();
    setProjects(prev => prev.map(proj => {
      if (proj.id !== projectId) return proj;
      return {
        ...proj,
        status: 'TERMINATED',
        userRefundableUSDC: proj.userContributionUSDC ? Math.round(proj.userContributionUSDC * (proj.escrowBalanceUSDC / Math.max(1, proj.totalRaisedUSDC))) : 0
      };
    }));

    const proj = projects.find(p => p.id === projectId);
    if (proj && proj.userContributionUSDC && proj.userContributionUSDC > 0) {
      const refundable = Math.round(proj.userContributionUSDC * (proj.escrowBalanceUSDC / Math.max(1, proj.totalRaisedUSDC)));
      if (refundable > 0) {
        setUserRefunds(prev => [{
          projectId,
          projectTitle: proj.title,
          contractAddress: proj.contractAddress,
          eligibleRefundUSDC: refundable,
          reason: `Dự án chấm dứt: ${reason}`,
          status: 'AVAILABLE'
        }, ...prev]);
      }
    }

    return { success: true, txHash };
  };

  const claimRefund = (projectId: string, userAddress: string) => {
    const txHash = generateTxHash();
    let refundedAmount = 0;

    setUserRefunds(prev => prev.map(ref => {
      if (ref.projectId === projectId && ref.status === 'AVAILABLE') {
        refundedAmount = ref.eligibleRefundUSDC;
        return {
          ...ref,
          status: 'CLAIMED',
          claimTxHash: txHash
        };
      }
      return ref;
    }));

    setProjects(prev => prev.map(proj => {
      if (proj.id !== projectId) return proj;
      return {
        ...proj,
        userRefundableUSDC: 0
      };
    }));

    setGlobalActivities(prev => [{
      id: `g-${Date.now()}`,
      projectId,
      projectTitle: 'Dự án',
      type: 'REFUND_CLAIMED',
      titleVi: 'Rút hoàn tiền Escrow',
      description: `Rút ${refundedAmount} Mock USDC hoàn trả về ví.`,
      timestamp: 'Vừa xong',
      txHash,
      actorAddress: userAddress,
      amountUSDC: refundedAmount,
      status: 'CONFIRMED'
    }, ...prev]);

    return { success: refundedAmount > 0, amount: refundedAmount, txHash };
  };

  const createProject = (newProjectData: Omit<Project, 'id' | 'contractAddress' | 'totalRaisedUSDC' | 'totalReleasedUSDC' | 'escrowBalanceUSDC' | 'contributorsCount' | 'daysRemaining' | 'documents' | 'activities'>) => {
    const newId = newProjectData.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || `proj-${Date.now()}`;
    const contractAddress = '0x' + Array.from({length: 40}, () => Math.floor(Math.random()*16).toString(16)).join('');
    const txHash = generateTxHash();

    const createdProject: Project = {
      ...newProjectData,
      id: newId,
      contractAddress,
      totalRaisedUSDC: 0,
      totalReleasedUSDC: 0,
      escrowBalanceUSDC: 0,
      contributorsCount: 0,
      daysRemaining: 45,
      documents: [],
      activities: [
        {
          id: `act-${Date.now()}`,
          type: 'PROJECT_CREATED',
          titleVi: 'Chiến dịch được khởi tạo trên Sepolia',
          description: `Triển khai hợp đồng ký quỹ Escrow cho mục tiêu ${newProjectData.fundingGoalUSDC} Mock USDC.`,
          timestamp: 'Vừa xong',
          txHash,
          actorAddress: newProjectData.founderAddress,
          status: 'CONFIRMED'
        }
      ]
    };

    setProjects(prev => [createdProject, ...prev]);

    setGlobalActivities(prev => [{
      id: `g-${Date.now()}`,
      projectId: newId,
      projectTitle: createdProject.title,
      type: 'PROJECT_CREATED',
      titleVi: 'Khởi tạo chiến dịch mới',
      description: `Chiến dịch ${createdProject.title} được triển khai trên Sepolia Testnet.`,
      timestamp: 'Vừa xong',
      txHash,
      actorAddress: createdProject.founderAddress,
      status: 'CONFIRMED'
    }, ...prev]);

    return { id: newId, txHash };
  };

  return (
    <ProjectContext.Provider
      value={{
        projects,
        getProjectById,
        contributeToProject,
        voteMilestone,
        submitMilestoneProof,
        openMilestoneVoting,
        releaseMilestoneFunds,
        terminateProject,
        claimRefund,
        createProject,
        userVotes,
        userRefunds,
        globalActivities
      }}
    >
      {children}
    </ProjectContext.Provider>
  );
};

export const useProjects = () => {
  const context = useContext(ProjectContext);
  if (!context) {
    throw new Error('useProjects must be used within a ProjectProvider');
  }
  return context;
};
