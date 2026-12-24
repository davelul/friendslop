import { it } from 'vitest';
import { hele } from './hele';
it.each([[4, 2], [5, 4]])('hel tur frø %i med %i spillere', hele, 120000);
