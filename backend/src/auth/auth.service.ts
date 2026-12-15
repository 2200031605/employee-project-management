import { BadRequestException, Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService, JwtSignOptions } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { createHash,randomBytes, randomUUID } from 'crypto';
import { UsersService } from '../users/users.service';
import { LoginDto } from './dto/login.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { RolesService } from '../roles/roles.service';
import type { AuthUser } from './current-user.decorator';

export interface JwtPayload {
  sub: number;
  email: string;
  role: string;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    private readonly rolesService: RolesService,
  ) {}
  private readonly logger = new Logger(AuthService.name);
  async login(dto: LoginDto) {
    const user = await this.usersService.findByEmail(dto.email);

    // Same message for wrong email and wrong password
    if (!user || !(await bcrypt.compare(dto.password, user.passwordHash))) {
      throw new UnauthorizedException('Invalid email or password');
    }
    if (!user.isActive) {
      throw new UnauthorizedException('Account is deactivated');
    }

    return this.issueTokens(user.id, user.email, user.role.name);
  }

  async refresh(refreshToken: string) {
    let payload: JwtPayload;
    try {
      payload = await this.jwtService.verifyAsync<JwtPayload>(refreshToken, {
        secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    const user = await this.usersService.findByIdWithRefreshToken(payload.sub);
    if (!user || !user.isActive || !user.refreshTokenHash) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    // Old (already rotated) token reused: revoke the session
    if (user.refreshTokenHash !== this.hash(refreshToken)) {
      await this.usersService.updateRefreshToken(user.id, null);
      throw new UnauthorizedException('Invalid refresh token');
    }

    return this.issueTokens(user.id, user.email, user.role.name);
  }

  async logout(userId: number) {
    await this.usersService.updateRefreshToken(userId, null);
    return { message: 'Logged out successfully' };
  }

  private async issueTokens(userId: number, email: string, role: string) {
    const payload: JwtPayload = { sub: userId, email, role };

    const accessToken = await this.jwtService.signAsync(payload, {
      secret: this.config.getOrThrow<string>('JWT_ACCESS_SECRET'),
      expiresIn: this.config.getOrThrow<string>(
        'JWT_ACCESS_EXPIRES',
      ) as JwtSignOptions['expiresIn'],
    });

    
    

    const refreshToken = await this.jwtService.signAsync(payload, {
      secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
      expiresIn: this.config.getOrThrow<string>(
        'JWT_REFRESH_EXPIRES',
      ) as JwtSignOptions['expiresIn'],
      jwtid: randomUUID(), // makes every refresh token unique
    });

    // Store only a hash, never the token itself
    await this.usersService.updateRefreshToken(userId, this.hash(refreshToken));

    return { accessToken, refreshToken };
  }

  private hash(token: string) {
    return createHash('sha256').update(token).digest('hex');
  }

    async forgotPassword(email: string) {
    // Same response whether or not the email exists
    const message = 'If this email is registered, a reset link has been sent';

    const user = await this.usersService.findByEmail(email);
    if (!user || !user.isActive) {
      return { message };
    }

    const token = randomBytes(32).toString('hex');
    const expires = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes
    await this.usersService.setResetToken(user.id, this.hash(token), expires);

    // Simulated email: a real app would send this link by mail
    this.logger.log(
      `Password reset link for ${user.email}: http://localhost:4200/reset-password?token=${token}`,
    );

    return { message };
  }

    async me(user: AuthUser) {
    const permissions = await this.rolesService.getPermissionsForRole(
      user.roleId,
    );
    return {
      id: user.id,
      email: user.email,
      role: user.role,
      permissions,
    };
  }

  async resetPassword(dto: ResetPasswordDto) {
    const user = await this.usersService.findByResetTokenHash(
      this.hash(dto.token),
    );

    if (
      !user ||
      !user.isActive ||
      !user.resetTokenExpires ||
      user.resetTokenExpires < new Date()
    ) {
      throw new BadRequestException('Invalid or expired reset token');
    }

    const passwordHash = await bcrypt.hash(dto.newPassword, 10);
    await this.usersService.updatePassword(user.id, passwordHash);

    return { message: 'Password has been reset successfully' };
  }
}
