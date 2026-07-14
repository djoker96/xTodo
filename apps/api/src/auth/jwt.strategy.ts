import { ExtractJwt, Strategy } from 'passport-jwt';
import { PassportStrategy } from '@nestjs/passport';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { Request } from 'express';
import { getJwtSecret } from './jwt.config';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private prisma: PrismaService) {
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([
        (request: Request) => {
          let data = request?.cookies?.['auth_token'];
          if (!data) {
            data = ExtractJwt.fromAuthHeaderAsBearerToken()(request);
          }
          return data;
        },
      ]),
      ignoreExpiration: false,
      secretOrKey: getJwtSecret(),
    });
  }

  async validate(payload: any) {
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      include: { organization: true },
    });
    if (
      !user ||
      user.status !== 'ACTIVE' ||
      !Number.isInteger(payload.sv) ||
      user.sessionVersion !== payload.sv ||
      user.organization?.isActive === false
    ) {
      throw new UnauthorizedException('User is inactive or not found');
    }
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { passwordHash, organization, sessionVersion, ...rest } = user;
    return {
      ...rest,
      organization: organization
        ? { name: organization.name, logoUrl: organization.logoUrl }
        : null,
    };
  }
}
