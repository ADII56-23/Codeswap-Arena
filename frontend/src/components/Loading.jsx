import React from 'react';
import { Loader2 } from 'lucide-react';

export default function Loading({ message = 'Loading CodeSwap Arena...' }) {
  return (
    <div className="flex flex-col items-center justify-center min-h-[50vh] p-8 text-center">
      <Loader2 className="w-10 h-10 text-[#facc15] animate-spin mb-4" />
      <p className="text-zinc-400 font-medium text-sm">{message}</p>
    </div>
  );
}
