import { UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

export const Authorization = () => UseGuards(AuthGuard('jwt'));
