/** Fixed by the ReviewCoordinator: 48 hours to review, 48 hours to try again. */
export const POLICY_PERIOD_SECONDS = 172_800n;
export const BEGINNER_PATH = '/bat-dau';
export const isBeginnerPath = (pathname: string) => pathname === BEGINNER_PATH || pathname.startsWith(`${BEGINNER_PATH}/`);
