import { it } from 'vitest';
import { velter } from './velter';
it('hvor ofte jolla velter: farvann 0, dag', () => velter(0, 'dag'), 90000);
