import { it } from 'vitest';
import { hele } from './hele';
it.each([[4, 2], [5, 4], [6, 4], [8, 3]])('hel tur frø %i med %i spillere', hele, 120000);
