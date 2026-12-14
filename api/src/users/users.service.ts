import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../entities/entities';

@Injectable()
export class UsersService {
  constructor(@InjectRepository(User) private repo: Repository<User>) {}

  findByEmail(email: string) { return this.repo.findOne({ where: { email: email.toLowerCase() } }); }
  findById(id: string) { return this.repo.findOne({ where: { id } }); }
  create(data: Partial<User>) { return this.repo.save(this.repo.create(data)); }

  static sanitize(u: User) {
    const { passwordHash, ...rest } = u;
    return rest;
  }
}
