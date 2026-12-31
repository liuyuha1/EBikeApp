import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { showMessage } from '../../components/dialogs';

// Only stop outputs initiated here. An emergency stop must never queue behind a start.
export function useOutput(finished = false) {
  const pending=useRef<(()=>Promise<unknown>) | null>(null);
  const generation=useRef(0);
  // A completed run no longer owns the output. Leaving that panel must not
  // cancel a later operation, or discard a pending identification result.
  useEffect(()=>{
    if (finished) pending.current=null;
  },[finished]);
  const stop=useCallback(async ()=>{
    const job=pending.current;
    if (!job) return;
    generation.current++;
    await job();
    if (pending.current===job) pending.current=null;
  },[]);
  useFocusEffect(useCallback(()=>{
    function release() {
      void stop().catch(()=>showMessage('无法确认输出已停止','请立即检查车端状态。'));
    }
    const sub=AppState.addEventListener('change',state=>{if(state!=='active') release();});
    return ()=>{sub.remove();release();};
  },[stop]));
  return {
    async start(job:()=>Promise<unknown>, off:()=>Promise<unknown>) {
      if (AppState.currentState!=='active') throw new Error('请在前台操作');
      const token=generation.current;
      pending.current=off;
      await job();
      if (generation.current!==token) await off();
    },
    clear() {generation.current++;pending.current=null;},
  };
}
