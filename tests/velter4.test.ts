import { it } from 'vitest';
import { velter } from './velter';
it('hvor ofte jolla velter: farvann 2, natt', () => velter(2, 'natt'), 90000);
