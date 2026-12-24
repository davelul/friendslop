import { it } from 'vitest';
import { velter } from './velter';
it('hvor ofte jolla velter: farvann 1, dag', () => velter(1, 'dag'), 90000);
