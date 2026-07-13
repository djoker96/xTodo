import { SetMetadata } from '@nestjs/common';
import { Role } from '@9chum/shared';

export const Roles = (...roles: Role[]) => SetMetadata('roles', roles);
