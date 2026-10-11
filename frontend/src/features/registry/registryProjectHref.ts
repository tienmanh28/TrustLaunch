/** Registry project IDs are bytes32, separate from demo slugs. */
export function registryProjectHref(projectId: string, legacy = false): string | undefined {
  if (!/^0x[0-9a-fA-F]{64}$/.test(projectId)) return undefined;
  return `/sepolia/projects/${projectId}${legacy ? '?registry=legacy' : ''}`;
}
