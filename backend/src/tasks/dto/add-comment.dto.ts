import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class AddCommentDto {
  @ApiProperty({ example: 'Started working on this' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  comment: string;
}