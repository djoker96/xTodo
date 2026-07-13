import { tenantMiddleware } from './prisma.service';
import { tenantStorage, TenantStore } from './common/tenant-context';

// Chạy middleware trong (hoặc ngoài) ngữ cảnh ALS và trả về params mà nó truyền cho next().
async function run(store: TenantStore | undefined, params: any): Promise<any> {
  let captured: any;
  const next = async (p: any) => {
    captured = p;
    return null;
  };
  const exec = () => tenantMiddleware(params, next);
  if (store) {
    await tenantStorage.run(store, exec);
  } else {
    await exec();
  }
  return captured;
}

const ORG = { organizationId: 'org-A', isSuperAdmin: false };

describe('tenantMiddleware', () => {
  it('chèn organizationId cho findMany model tenant khi có ngữ cảnh', async () => {
    const out = await run(ORG, { model: 'Task', action: 'findMany', args: {} });
    expect(out.args.where).toEqual({ AND: [{}, { organizationId: 'org-A' }] });
  });

  it('giữ nguyên where cũ (AND thêm org, không đè)', async () => {
    const out = await run(ORG, {
      model: 'Task',
      action: 'findMany',
      args: { where: { status: 'OPEN' } },
    });
    expect(out.args.where).toEqual({
      AND: [{ status: 'OPEN' }, { organizationId: 'org-A' }],
    });
  });

  it('scope cả count/aggregate/groupBy/findFirst', async () => {
    for (const action of ['count', 'aggregate', 'groupBy', 'findFirst']) {
      const out = await run(ORG, { model: 'User', action, args: {} });
      expect(out.args.where).toEqual({
        AND: [{}, { organizationId: 'org-A' }],
      });
    }
  });

  it('KHÔNG scope findUnique/update/delete (địa chỉ bằng id)', async () => {
    for (const action of ['findUnique', 'update', 'delete']) {
      const out = await run(ORG, {
        model: 'Task',
        action,
        args: { where: { id: 'x' } },
      });
      expect(out.args.where).toEqual({ id: 'x' });
    }
  });

  it('KHÔNG scope model không phải tenant', async () => {
    const out = await run(ORG, {
      model: 'ChatMessage',
      action: 'findMany',
      args: { where: { threadId: 't' } },
    });
    expect(out.args.where).toEqual({ threadId: 't' });
  });

  it('super-admin bỏ qua scope (thấy mọi org)', async () => {
    const out = await run(
      { organizationId: null, isSuperAdmin: true },
      { model: 'Task', action: 'findMany', args: {} },
    );
    expect(out.args.where).toBeUndefined();
  });

  it('ngoài request (không có store, vd cron) → no-op', async () => {
    const out = await run(undefined, {
      model: 'Task',
      action: 'findMany',
      args: {},
    });
    expect(out.args.where).toBeUndefined();
  });
});
