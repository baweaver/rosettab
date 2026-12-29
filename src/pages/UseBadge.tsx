import React from 'react';
import { USES } from '../library/library';
import { Piece } from '../library/types';

const COLORS = {
  any: 'text-teal-800 dark:text-teal-200 border-teal-600',
  noncommercial: 'text-amber-800 dark:text-amber-200 border-amber-600',
  personal: 'text-rose-800 dark:text-rose-200 border-rose-600',
};

const UseBadge: React.FC<{ use: Piece['use'] }> = ({ use }) => (
  <span title={USES[use].about} className={`inline-block ml-1 px-2 py-0.5 rounded-full border text-xs whitespace-nowrap ${COLORS[use]}`}>
    {USES[use].label}
  </span>
);

export default UseBadge;
