import { it } from 'vitest';
import { hele } from './hele';
it.each([[1, 1], [2, 1], [3, 1]])('hel tur frø %i med %i spillere', hele, 120000);
