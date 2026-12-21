import type { RawObservation, VisionAdapter, VisionRequest } from '../types.js';
import { HybridActEngine } from '../core/engine.js';
import { MemoryAdapter } from './memory.js';

/**
 * Optional deterministic local-vision fixture used by the CLI demo only.
 * It is NOT a real VLM; production hosts plug Qwen3-VL / local Grounding here.
 */
export class DemoVisionAdapter implements VisionAdapter {
  async inspect(request: VisionRequest) {
    return {
      answer: `fixture reading for "${request.query}": peak bar is Thursday (86 orders).`,
      points: [{ x: 497, y: 503, label: 'highest bar · Thursday' }],
      tokens: 236,
    };
  }
}

/**
 * A throwaway simulated "expense approval" app for the CLI demo and tests:
 * two fields, a checkbox, real submit semantics, a fake-success trap ("保存草稿")
 * and a high-risk action ("发送邮件通知") that is stopped by the HITL gate.
 */
export function createDemoAdapter(): MemoryAdapter {
  const initial: RawObservation = {
    epoch: 1,
    url: 'https://expenses.example/new',
    title: '差旅报销 · 新申请',
    viewport: { width: 1280, height: 800 },
    elements: [
      { ref: 'e1', role: 'heading', name: '差旅报销 · 新申请', region: 'header' },
      { ref: 'e6', role: 'status', name: '未提交', badge: '草稿', region: 'header' },
      {
        ref: 'e2',
        role: 'input',
        name: '报销事由',
        value: '',
        required: true,
        region: 'form',
        box: { x: 436, y: 180, width: 320, height: 36 },
      },
      {
        ref: 'e3',
        role: 'input',
        name: '报销金额',
        value: '',
        required: true,
        region: 'form',
        box: { x: 436, y: 236, width: 320, height: 36 },
      },
      {
        ref: 'e4',
        role: 'checkbox',
        name: '我已确认费用属实',
        checked: false,
        region: 'form',
        box: { x: 436, y: 292, width: 22, height: 22 },
      },
      {
        ref: 'e5',
        role: 'button',
        name: '提交审批',
        region: 'actions',
        box: { x: 436, y: 350, width: 136, height: 40 },
      },
      {
        ref: 'e7',
        role: 'button',
        name: '保存草稿',
        region: 'actions',
        box: { x: 588, y: 350, width: 128, height: 40 },
      },
      {
        ref: 'e8',
        role: 'button',
        name: '发送邮件通知',
        highRisk: true,
        region: 'actions',
        box: { x: 732, y: 350, width: 168, height: 40 },
      },
    ],
  };

  return new MemoryAdapter(initial, {
    name: 'demo-expense-adapter',
    kind: 'simulated-web',
    onPerform(step, adapter) {
      if (step.op === 'click' && step.ref === 'e5') {
        const reason = adapter.getElement('e2')?.value ?? '';
        const amount = adapter.getElement('e3')?.value ?? '';
        const confirmed = adapter.getElement('e4')?.checked === true;
        if (reason && amount && confirmed) {
          adapter.queueNetwork({
            url: 'https://expenses.example/api/submit',
            method: 'POST',
            status: 200,
            ok: true,
            body: { success: true, receipt: 'R-2026-001' },
          });
          adapter.updateElement('e6', { name: '已提交', badge: '已提交' });
          adapter.updateElement('e5', { name: '已提交', enabled: false });
        } else {
          adapter.queueNetwork({
            url: 'https://expenses.example/api/submit',
            method: 'POST',
            status: 422,
            ok: false,
            body: { success: false, error: 'required fields are empty' },
          });
        }
      }
      if (step.op === 'click' && step.ref === 'e8') {
        adapter.queueNetwork({
          url: 'https://expenses.example/api/notify',
          method: 'POST',
          status: 200,
          ok: true,
          body: { success: true, sent: 1 },
        });
        adapter.updateElement('e6', { name: '审批通知已发送', badge: '已发送' });
      }
      // e7 "保存草稿" intentionally returns success without changing state:
      // the verifier must return UNVERIFIED_NO_EFFECT instead of trusting it.
    },
  });
}

export function createDemoEngine(): HybridActEngine {
  return new HybridActEngine({
    adapter: createDemoAdapter(),
    vision: new DemoVisionAdapter(),
  });
}
