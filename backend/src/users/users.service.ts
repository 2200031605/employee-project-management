import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from './entities/user.entity';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly usersRepo: Repository<User>,
  ) {}

  // Login: needs passwordHash, which is hidden by default
  findByEmail(email: string) {
    return this.usersRepo
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .leftJoinAndSelect('user.role', 'role')
      .where('user.email = :email', { email })
      .getOne();
  }

  // Used after the access token is verified
  findById(id: number) {
    return this.usersRepo.findOne({
      where: { id },
      relations: { role: true },
    });
  }

  // Refresh: needs refreshTokenHash, which is hidden by default
  findByIdWithRefreshToken(id: number) {
    return this.usersRepo
      .createQueryBuilder('user')
      .addSelect('user.refreshTokenHash')
      .leftJoinAndSelect('user.role', 'role')
      .where('user.id = :id', { id })
      .getOne();
  }

  // Login/refresh: save new hash. Logout: pass null
  updateRefreshToken(id: number, refreshTokenHash: string | null) {
    return this.usersRepo.update(id, { refreshTokenHash });
  }

    setResetToken(id: number, resetTokenHash: string, resetTokenExpires: Date) {
    return this.usersRepo.update(id, { resetTokenHash, resetTokenExpires });
  }

  findByResetTokenHash(resetTokenHash: string) {
    return this.usersRepo
      .createQueryBuilder('user')
      .where('user.resetTokenHash = :resetTokenHash', { resetTokenHash })
      .getOne();
  }

  // New password saved; reset token and all sessions cleared
  updatePassword(id: number, passwordHash: string) {
    return this.usersRepo.update(id, {
      passwordHash,
      resetTokenHash: null,
      resetTokenExpires: null,
      refreshTokenHash: null,
    });
  }
}