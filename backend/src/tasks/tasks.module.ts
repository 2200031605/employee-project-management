import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Task } from './entities/task.entity';
import { TaskComment } from './entities/task-comment.entity';
import { TaskAttachment } from './entities/task-attachment.entity';
import { TaskStatusHistory } from './entities/task-status-history.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Task,
      TaskComment,
      TaskAttachment,
      TaskStatusHistory,
    ]),
  ],
  exports: [TypeOrmModule],
})
export class TasksModule {}
