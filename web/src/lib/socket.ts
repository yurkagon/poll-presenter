import { useEffect } from 'react';
import { io } from 'socket.io-client';

import { POLL_UPDATED } from '@shared/types';

export function useLivePoll(refresh: () => void) {
  useEffect(() => {
    const socket = io({ transports: ['websocket'], autoConnect: false });
    socket.on('connect', refresh);
    socket.on(POLL_UPDATED, refresh);
    socket.connect();
    return () => {
      socket.off('connect', refresh);
      socket.off(POLL_UPDATED, refresh);
      socket.disconnect();
    };
  }, [refresh]);
}
