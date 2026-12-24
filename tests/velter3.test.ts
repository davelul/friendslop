import { it } from 'vitest';
import { velter } from './velter';
it('hvor ofte jolla velter: farvann 2, dag', () => velter(2, 'dag'), 90000);
