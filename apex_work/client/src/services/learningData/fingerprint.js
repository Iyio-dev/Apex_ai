import {createHash} from 'node:crypto';
const normalize = value => String(value??'').normalize('NFC').trim().replace(/\s+/g,' ');
// Ignore option order, but retain case and the correct option's content (math is case-sensitive).
export function questionFingerprint(topicId,q){
 return createHash('sha256').update(JSON.stringify([String(topicId),normalize(q.text),q.options.map(normalize).sort(),normalize(q.options[q.correctIndex])])).digest('hex');
}
