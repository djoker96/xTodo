import { occursOn, describeRecurrence, isValidRecurrence } from '@9chum/shared';
import { TasksService } from './tasks.service';

describe('occursOn', () => {
  // 2026-07-12 là Chủ nhật; 2026-07-14 là thứ 3 (tuần 2 của tháng: ngày 8-14)
  it('CUSTOM_DATES: chỉ đúng ngày trong danh sách', () => {
    const rec = {
      type: 'CUSTOM_DATES',
      anchorDate: '2026-07-12',
      dates: ['2026-07-15', '2026-08-01'],
    } as any;
    expect(occursOn(rec, '2026-07-15')).toBe(true);
    expect(occursOn(rec, '2026-07-16')).toBe(false);
  });
  it('DAILY: mọi ngày từ anchor trở đi, trước anchor thì không', () => {
    const rec = { type: 'DAILY', anchorDate: '2026-07-12' } as any;
    expect(occursOn(rec, '2026-07-12')).toBe(true);
    expect(occursOn(rec, '2026-09-30')).toBe(true);
    expect(occursOn(rec, '2026-07-11')).toBe(false);
  });
  it('WEEKLY_SAME_DAY: đúng thứ của anchor', () => {
    const rec = { type: 'WEEKLY_SAME_DAY', anchorDate: '2026-07-14' } as any; // thứ 3
    expect(occursOn(rec, '2026-07-21')).toBe(true); // thứ 3 tuần sau
    expect(occursOn(rec, '2026-07-22')).toBe(false);
    expect(occursOn(rec, '2026-07-07')).toBe(false); // thứ 3 nhưng trước anchor
  });
  it('MONTHLY_SAME_DAY: đúng mùng của anchor', () => {
    const rec = { type: 'MONTHLY_SAME_DAY', anchorDate: '2026-07-14' } as any;
    expect(occursOn(rec, '2026-08-14')).toBe(true);
    expect(occursOn(rec, '2026-08-15')).toBe(false);
  });
  it('WEEKLY_DAYS: thuộc các thứ đã chọn', () => {
    const rec = {
      type: 'WEEKLY_DAYS',
      anchorDate: '2026-07-12',
      weekdays: [2, 4],
    } as any; // T3, T5
    expect(occursOn(rec, '2026-07-14')).toBe(true); // thứ 3
    expect(occursOn(rec, '2026-07-16')).toBe(true); // thứ 5
    expect(occursOn(rec, '2026-07-17')).toBe(false); // thứ 6
  });
  it('MONTHLY_DAYS: đúng thứ VÀ đúng tuần-trong-tháng của anchor', () => {
    // anchor 2026-07-14 nằm ở tuần thứ 2 của tháng (ngày 8→14)
    const rec = {
      type: 'MONTHLY_DAYS',
      anchorDate: '2026-07-14',
      weekdays: [2],
    } as any;
    expect(occursOn(rec, '2026-08-11')).toBe(true); // thứ 3, ngày 11 → tuần 2
    expect(occursOn(rec, '2026-08-04')).toBe(false); // thứ 3 nhưng tuần 1
    expect(occursOn(rec, '2026-08-18')).toBe(false); // thứ 3 nhưng tuần 3
  });
});

describe('describeRecurrence', () => {
  it('mô tả tiếng Việt', () => {
    expect(
      describeRecurrence({ type: 'DAILY', anchorDate: '2026-07-12' }),
    ).toBe('Hàng ngày');
    expect(
      describeRecurrence({ type: 'WEEKLY_SAME_DAY', anchorDate: '2026-07-14' }),
    ).toBe('Thứ 3 hàng tuần');
    expect(
      describeRecurrence({
        type: 'MONTHLY_SAME_DAY',
        anchorDate: '2026-07-14',
      }),
    ).toBe('Ngày 14 hàng tháng');
    expect(
      describeRecurrence({
        type: 'WEEKLY_DAYS',
        anchorDate: '2026-07-12',
        weekdays: [2, 4],
      }),
    ).toBe('Thứ 3, Thứ 5 hàng tuần');
    expect(
      describeRecurrence({
        type: 'MONTHLY_DAYS',
        anchorDate: '2026-07-14',
        weekdays: [2],
      }),
    ).toBe('Thứ 3 tuần 2 hàng tháng');
    expect(
      describeRecurrence({
        type: 'CUSTOM_DATES',
        anchorDate: '2026-07-12',
        dates: ['2026-07-15', '2026-08-01'],
      }),
    ).toBe('2 ngày tùy chọn');
  });
});

describe('isValidRecurrence', () => {
  it('chặn shape sai', () => {
    expect(isValidRecurrence(null)).toBe(false);
    expect(isValidRecurrence({ type: 'DAILY' })).toBe(false); // thiếu anchorDate
    expect(
      isValidRecurrence({
        type: 'WEEKLY_DAYS',
        anchorDate: '2026-07-12',
        weekdays: [],
      }),
    ).toBe(false);
    expect(
      isValidRecurrence({
        type: 'CUSTOM_DATES',
        anchorDate: '2026-07-12',
        dates: [],
      }),
    ).toBe(false);
    expect(isValidRecurrence({ type: 'DAILY', anchorDate: '2026-07-12' })).toBe(
      true,
    );
  });
});

describe('TasksService recurrence due date', () => {
  it('keeps a due date on a recurring task', async () => {
    const create = jest.fn().mockImplementation(({ data }) => ({
      id: 't1',
      ...data,
      owner: { fullName: 'Admin' },
      assignees: [],
    }));
    const service = new TasksService(
      {
        $queryRaw: jest.fn().mockResolvedValue([{ count: 1 }]),
        task: { create },
      } as any,
      { createNotification: jest.fn() } as any,
    );

    await service.create(
      {
        title: 'Task lặp có hạn',
        assigneeIds: [],
        dueDate: '2026-07-31',
        recurrence: { type: 'DAILY', anchorDate: '2026-07-15' },
      },
      'u1',
      'o1',
    );

    expect(create.mock.calls[0][0].data.dueDate).toEqual(
      new Date('2026-07-31'),
    );
  });
});
