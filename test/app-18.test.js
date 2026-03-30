import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';

function iso(date) {
  return new Date(date).toISOString();
}

test('todo 생성 시 마감 24시간 전/1시간 전 알림이 생성된다', () => {
  const app = createApp();
  const dueAt = '2026-04-02T10:00:00.000Z';

  const created = app.handleRequest('POST', '/api/todos', {
    title: '월간 회고 작성',
    dueAt,
  });

  assert.equal(created.status, 201);
  assert.equal(created.body.reminders.length, 2);

  const schedule = created.body.reminders.map((r) => r.sendAt).sort();
  assert.deepEqual(schedule, [
    iso('2026-04-01T10:00:00.000Z'),
    iso('2026-04-02T09:00:00.000Z'),
  ]);
});

test('알림 클릭 시 todo 상세 딥링크를 반환한다', () => {
  const app = createApp();
  const created = app.handleRequest('POST', '/api/todos', {
    title: '발표 자료 정리',
    dueAt: '2026-04-03T15:00:00.000Z',
  });

  const reminderId = created.body.reminders[0].id;
  const clicked = app.handleRequest('POST', `/api/reminders/${reminderId}/click`);

  assert.equal(clicked.status, 200);
  assert.equal(clicked.body.deepLink, `/todo/${created.body.todo.id}`);
});

test('place 주소가 있으면 item 상세에 지도 CTA를 제공한다', () => {
  const app = createApp();

  const created = app.handleRequest('POST', '/api/items', {
    title: '북카페 방문 메모',
    place: {
      name: '여름서점',
      address: '서울시 마포구 독막로 1',
    },
  });

  const detail = app.handleRequest('GET', `/api/items/${created.body.id}`);

  assert.equal(detail.status, 200);
  assert.equal(detail.body.mapCta.enabled, true);
  assert.equal(detail.body.mapCta.label, '지도 열기');
  assert.match(detail.body.mapCta.url, /^https:\/\/maps\.google\.com\/\?q=/);
});

test('place 주소가 없으면 item 상세에 지도 CTA를 비활성화한다', () => {
  const app = createApp();

  const created = app.handleRequest('POST', '/api/items', {
    title: '미확인 장소 메모',
    place: {
      name: '익명 장소',
      address: '',
    },
  });

  const detail = app.handleRequest('GET', `/api/items/${created.body.id}`);

  assert.equal(detail.status, 200);
  assert.equal(detail.body.mapCta.enabled, false);
  assert.equal(detail.body.mapCta.message, '주소 정보가 없어 지도를 열 수 없습니다.');
});
