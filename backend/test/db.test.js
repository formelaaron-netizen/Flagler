const test = require('node:test'); const assert = require('node:assert');
const D = require('../src/db');
test('ok wymaga źródła i lokalizacji', () => {
  const db = D.open(':memory:');
  db.exec("INSERT INTO metric VALUES ('market_value','Wartość rynku','mld zł','x'); INSERT INTO segment(id,name) VALUES ('M75','Weterynaria')");
  assert.throws(() => D.addObservation(db, { segment_id: 'M75', metric_id: 'market_value', value: 1, period: '2024', status: 'ok' }));
  const sid = D.addSource(db, { name: 'GUS', url: 'https://stat.gov.pl/x' });
  const id = D.addObservation(db, { segment_id: 'M75', metric_id: 'market_value', value: 1, period: '2024', status: 'ok', source_id: sid, source_locator: 'Tab. 1' });
  const id2 = D.addObservation(db, { segment_id: 'M75', metric_id: 'market_value', value: 2, period: '2024', status: 'est' });
  assert.equal(db.prepare('SELECT COUNT(*) c FROM observation WHERE is_primary=1').get().c, 1);
  assert.ok(id2 > id);
  assert.throws(() => D.addSource(db, { name: 'x', url: 'nie-link' }));
});
