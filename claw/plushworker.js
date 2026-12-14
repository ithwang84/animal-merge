// 봉제인형 모양 계산 Worker (화면이 멈추지 않게, 여러 개를 동시에)
import { buildCloth } from './plushcore.js';
onmessage = e => {
  const { id, prims, paints, h } = e.data, r = buildCloth(prims, paints, h);
  postMessage({ id, ...r }, [r.P.buffer, r.N.buffer, r.C.buffer, r.idx.buffer]);
};
