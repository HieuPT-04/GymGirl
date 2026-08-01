export type MobileRole = 'customer' | 'pt';

export const backendRoleFor = (role: MobileRole): 'USER' | 'PT' =>
  role === 'customer' ? 'USER' : 'PT';
