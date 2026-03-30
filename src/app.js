const MAP_CTA_FALLBACK_MESSAGE = '주소 정보가 없어 지도를 열 수 없습니다.';

function toIso(date) {
  return new Date(date).toISOString();
}

function createReminderSchedule(dueAt) {
  const dueMs = new Date(dueAt).getTime();
  const oneHour = 60 * 60 * 1000;

  return [dueMs - 24 * oneHour, dueMs - oneHour].map((sendAtMs) => ({
    sendAt: toIso(sendAtMs),
  }));
}

function buildMapCta(place) {
  const address = place?.address?.trim() ?? '';

  if (!address) {
    return {
      enabled: false,
      label: '지도 열기',
      message: MAP_CTA_FALLBACK_MESSAGE,
      url: null,
    };
  }

  return {
    enabled: true,
    label: '지도 열기',
    message: null,
    url: `https://maps.google.com/?q=${encodeURIComponent(address)}`,
  };
}

export function createApp() {
  let nextTodoId = 1;
  let nextReminderId = 1;
  let nextItemId = 1;

  const todos = new Map();
  const reminders = new Map();
  const items = new Map();

  function notFound(message) {
    return {
      status: 404,
      body: {
        message,
      },
    };
  }

  function createTodo(body = {}) {
    const dueAt = body.dueAt;

    if (!dueAt || Number.isNaN(new Date(dueAt).getTime())) {
      return {
        status: 400,
        body: {
          message: '유효한 dueAt이 필요합니다.',
        },
      };
    }

    const todo = {
      id: String(nextTodoId++),
      title: body.title ?? '',
      dueAt: toIso(dueAt),
    };

    todos.set(todo.id, todo);

    const scheduled = createReminderSchedule(todo.dueAt).map((entry) => {
      const reminder = {
        id: String(nextReminderId++),
        todoId: todo.id,
        sendAt: entry.sendAt,
        sentAt: null,
        status: 'scheduled',
      };
      reminders.set(reminder.id, reminder);
      return reminder;
    });

    return {
      status: 201,
      body: {
        todo,
        reminders: scheduled,
      },
    };
  }

  function clickReminder(reminderId) {
    const reminder = reminders.get(reminderId);

    if (!reminder) {
      return notFound('알림을 찾을 수 없습니다.');
    }

    return {
      status: 200,
      body: {
        reminderId,
        deepLink: `/todo/${reminder.todoId}`,
      },
    };
  }

  function createItem(body = {}) {
    const item = {
      id: String(nextItemId++),
      title: body.title ?? '',
      place: {
        name: body.place?.name ?? '',
        address: body.place?.address ?? '',
      },
    };

    items.set(item.id, item);

    return {
      status: 201,
      body: item,
    };
  }

  function getItem(itemId) {
    const item = items.get(itemId);

    if (!item) {
      return notFound('아이템을 찾을 수 없습니다.');
    }

    return {
      status: 200,
      body: {
        ...item,
        mapCta: buildMapCta(item.place),
      },
    };
  }

  function handleRequest(method, path, body) {
    if (method === 'POST' && path === '/api/todos') {
      return createTodo(body);
    }

    if (method === 'POST' && path === '/api/items') {
      return createItem(body);
    }

    const reminderClickMatch = path.match(/^\/api\/reminders\/([^/]+)\/click$/);
    if (method === 'POST' && reminderClickMatch) {
      return clickReminder(reminderClickMatch[1]);
    }

    const itemDetailMatch = path.match(/^\/api\/items\/([^/]+)$/);
    if (method === 'GET' && itemDetailMatch) {
      return getItem(itemDetailMatch[1]);
    }

    return notFound('요청한 경로를 찾을 수 없습니다.');
  }

  return {
    handleRequest,
    state: {
      todos,
      reminders,
      items,
    },
  };
}
