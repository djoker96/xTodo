import {
  addToYmd,
  checkReminderFire,
  buildReminderRecurrence,
  reminderRepeatOptionOf,
  describeNotifyBefore,
  isValidNotifyBefore,
} from '@9chum/shared';

describe('addToYmd', () => {
  it('cộng ngày / tuần / tháng', () => {
    expect(addToYmd('2026-07-12', 1, 'DAY')).toBe('2026-07-13');
    expect(addToYmd('2026-07-12', 2, 'WEEK')).toBe('2026-07-26');
    expect(addToYmd('2026-07-12', 1, 'MONTH')).toBe('2026-08-12');
    expect(addToYmd('2026-12-31', 1, 'DAY')).toBe('2027-01-01');
  });
});

describe('isValidNotifyBefore / describeNotifyBefore', () => {
  it('validate và mô tả', () => {
    expect(isValidNotifyBefore({ value: 2, unit: 'DAY' })).toBe(true);
    expect(isValidNotifyBefore({ value: 0, unit: 'DAY' })).toBe(false);
    expect(isValidNotifyBefore({ value: 1, unit: 'YEAR' })).toBe(false);
    expect(isValidNotifyBefore(null)).toBe(false);
    expect(isValidNotifyBefore({ value: 30, unit: 'MINUTE' })).toBe(true);
    expect(isValidNotifyBefore({ value: 1, unit: 'HOUR' })).toBe(true);
    expect(describeNotifyBefore({ value: 1, unit: 'WEEK' })).toBe(
      'Trước 1 tuần',
    );
    expect(describeNotifyBefore({ value: 30, unit: 'MINUTE' })).toBe(
      'Trước 30 phút',
    );
    expect(describeNotifyBefore({ value: 1, unit: 'HOUR' })).toBe(
      'Trước 1 giờ',
    );
  });
});

describe('buildReminderRecurrence / reminderRepeatOptionOf', () => {
  it('map option → Recurrence và ngược lại', () => {
    expect(buildReminderRecurrence('NONE', '2026-07-12', [])).toBeNull();
    expect(buildReminderRecurrence('DAILY', '2026-07-12', [])).toEqual({
      type: 'DAILY',
      anchorDate: '2026-07-12',
    });
    expect(buildReminderRecurrence('WEEKDAYS', '2026-07-12', [])).toEqual({
      type: 'WEEKLY_DAYS',
      anchorDate: '2026-07-12',
      weekdays: [1, 2, 3, 4, 5],
    });
    expect(buildReminderRecurrence('WEEKEND', '2026-07-12', [])).toEqual({
      type: 'WEEKLY_DAYS',
      anchorDate: '2026-07-12',
      weekdays: [6, 0],
    });
    expect(buildReminderRecurrence('WEEKLY', '2026-07-12', [])).toEqual({
      type: 'WEEKLY_SAME_DAY',
      anchorDate: '2026-07-12',
    });
    expect(buildReminderRecurrence('MONTHLY', '2026-07-12', [])).toEqual({
      type: 'MONTHLY_SAME_DAY',
      anchorDate: '2026-07-12',
    });
    expect(
      buildReminderRecurrence('CUSTOM', '2026-07-12', ['2026-07-20']),
    ).toEqual({
      type: 'CUSTOM_DATES',
      anchorDate: '2026-07-12',
      dates: ['2026-07-20'],
    });
    // round-trip
    for (const opt of [
      'NONE',
      'DAILY',
      'WEEKDAYS',
      'WEEKEND',
      'WEEKLY',
      'MONTHLY',
      'CUSTOM',
    ] as const) {
      expect(
        reminderRepeatOptionOf(
          buildReminderRecurrence(opt, '2026-07-12', ['2026-07-20']),
        ),
      ).toBe(opt);
    }
  });
});

describe('checkReminderFire', () => {
  const base = {
    remindAtYmd: '2026-07-12',
    remindAtHm: '09:00',
    recurrence: null,
    notifyBefore: null,
    todayYmd: '2026-07-12',
    nowHm: '09:00',
    lastFiredYmd: null,
    lastPreFiredYmd: null,
  };
  it('một lần: bắn đúng ngày khi đến giờ, không bắn lại cùng ngày', () => {
    expect(checkReminderFire(base).fireMain).toBe(true);
    expect(checkReminderFire({ ...base, nowHm: '08:59' }).fireMain).toBe(false);
    expect(
      checkReminderFire({ ...base, todayYmd: '2026-07-11' }).fireMain,
    ).toBe(false);
    expect(
      checkReminderFire({ ...base, lastFiredYmd: '2026-07-12' }).fireMain,
    ).toBe(false);
  });
  it('lặp hàng ngày: bắn mỗi ngày từ anchor', () => {
    const rec = { type: 'DAILY', anchorDate: '2026-07-12' } as any;
    expect(
      checkReminderFire({ ...base, recurrence: rec, todayYmd: '2026-07-15' })
        .fireMain,
    ).toBe(true);
    expect(
      checkReminderFire({ ...base, recurrence: rec, todayYmd: '2026-07-10' })
        .fireMain,
    ).toBe(false);
  });
  it('thông báo trước 1 ngày: bắn pre hôm trước, không bắn pre trùng ngày đã bắn', () => {
    const i = {
      ...base,
      notifyBefore: { value: 1, unit: 'DAY' } as any,
      todayYmd: '2026-07-11',
    };
    const r = checkReminderFire(i);
    expect(r.firePre).toBe(true);
    expect(r.fireMain).toBe(false);
    expect(
      checkReminderFire({ ...i, lastPreFiredYmd: '2026-07-11' }).firePre,
    ).toBe(false);
    expect(checkReminderFire({ ...i, nowHm: '08:00' }).firePre).toBe(false);
  });
  it('trước 30 phút: pre bắn cùng ngày tại (giờ hẹn − 30ph)', () => {
    // hẹn 09:00, pre tại 08:30
    const i = { ...base, notifyBefore: { value: 30, unit: 'MINUTE' } as any };
    expect(checkReminderFire({ ...i, nowHm: '08:30' }).firePre).toBe(true);
    expect(checkReminderFire({ ...i, nowHm: '08:29' }).firePre).toBe(false);
    expect(
      checkReminderFire({ ...i, nowHm: '08:30', lastPreFiredYmd: '2026-07-12' })
        .firePre,
    ).toBe(false);
  });
  it('trước 1 giờ: pre bắn cùng ngày tại (giờ hẹn − 1h)', () => {
    const i = { ...base, notifyBefore: { value: 1, unit: 'HOUR' } as any };
    expect(checkReminderFire({ ...i, nowHm: '08:00' }).firePre).toBe(true);
    expect(checkReminderFire({ ...i, nowHm: '07:59' }).firePre).toBe(false);
  });
  it('trước 30 phút qua nửa đêm: hẹn 00:15 → pre 23:45 hôm trước', () => {
    const i = {
      ...base,
      remindAtHm: '00:15',
      notifyBefore: { value: 30, unit: 'MINUTE' } as any,
      todayYmd: '2026-07-11',
      nowHm: '23:45',
    };
    expect(checkReminderFire(i).firePre).toBe(true);
    expect(checkReminderFire({ ...i, nowHm: '23:44' }).firePre).toBe(false);
  });
  it('lặp + thông báo trước 1 tuần: pre bắn khi (hôm nay + 7 ngày) là một kỳ lặp', () => {
    const rec = { type: 'WEEKLY_SAME_DAY', anchorDate: '2026-07-12' } as any; // Chủ nhật
    const i = {
      ...base,
      recurrence: rec,
      notifyBefore: { value: 1, unit: 'WEEK' } as any,
      todayYmd: '2026-07-12',
    };
    const r = checkReminderFire(i); // hôm nay CN: main bắn, và CN tuần sau cũng là kỳ lặp → pre bắn
    expect(r.fireMain).toBe(true);
    expect(r.firePre).toBe(true);
  });
});
