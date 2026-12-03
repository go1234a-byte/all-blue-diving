/**
 * Claude API 호출 (서버 API 라우트 전용).
 * ANTHROPIC_API_KEY 가 없거나 호출이 실패하면 lib/mockAi 결과를 돌려줍니다.
 */
import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { z } from 'zod';

import { mockDiary, mockMenus, mockOrder } from '@/lib/mockAi';
import type { AiSource, DiaryResult, MenuItem, OrderLine, Place } from '@/lib/types';

const MODEL = process.env.ANTHROPIC_MODEL || 'claude-opus-5-5';

let client: Anthropic | null = null;
function getClient(): Anthropic | null {
  if (!process.env.ANTHROPIC_API_KEY) return null;
  client ??= new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY, timeout: 45_000, maxRetries: 1 });
  return client;
}

export const claudeEnabled = () => !!process.env.ANTHROPIC_API_KEY;

const SYSTEM = [
  '너는 2D 아바타 가상 여행 앱의 연출 담당이다.',
  '사용자의 아바타가 실제 식당에 들어가 주문하고 먹는 장면을 만든다.',
  '모든 문장은 자연스러운 한국어로 쓴다. 가게에서 실제로 팔 법한 메뉴만 쓰고, 리뷰에 근거가 없으면 지어내지 말고 가게 종류에서 무난한 대표 메뉴를 고른다.',
  '가격은 그 나라 통화 표기(예: ¥1,200, 12,000원)로 쓰고, 모르면 "가격 정보 없음"이라고 쓴다.',
].join('\n');

function placeContext(place: Place): string {
  const reviews = place.reviews
    .slice(0, 5)
    .map((r, i) => `${i + 1}. (${r.rating}점) ${r.text.replace(/\s+/g, ' ').slice(0, 400)}`)
    .join('\n');
  return [
    `가게: ${place.name}`,
    `도시: ${place.city}`,
    `종류: ${place.category}`,
    place.rating ? `평점: ${place.rating} (${place.ratingCount ?? 0}명)` : '',
    `리뷰:\n${reviews || '(리뷰 없음)'}`,
  ]
    .filter(Boolean)
    .join('\n');
}

/** 구조화 출력 + 서버 측 거절 대체 모델(fallbacks) */
async function ask<T extends z.ZodType>(schema: T, prompt: string): Promise<z.infer<T> | null> {
  const c = getClient();
  if (!c) return null;
  try {
    const res = await c.beta.messages.parse({
      model: MODEL,
      max_tokens: 4000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'low', format: betaZodOutputFormat(schema) },
      system: SYSTEM,
      messages: [{ role: 'user', content: prompt }],
    });
    if (res.stop_reason === 'refusal' || res.stop_reason === 'max_tokens') return null;
    return (res.parsed_output as z.infer<T> | null) ?? null;
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError) console.warn('[claude] rate limited');
    else if (err instanceof Anthropic.AuthenticationError) console.warn('[claude] invalid ANTHROPIC_API_KEY');
    else if (err instanceof Anthropic.APIError) console.warn(`[claude] API error ${err.status}: ${err.message}`);
    else console.warn('[claude] request failed', err);
    return null;
  }
}

const MenuSchema = z.object({
  menus: z
    .array(
      z.object({
        name: z.string().describe('메뉴 이름'),
        description: z.string().describe('한 줄 설명, 40자 이내'),
        price: z.string().describe('가격 표기'),
        emoji: z.string().describe('메뉴를 나타내는 이모지 1개'),
        reason: z.string().describe('리뷰를 근거로 한 추천 이유, 60자 이내'),
      }),
    )
    .describe('추천 메뉴 정확히 3개'),
});

export async function generateMenus(place: Place): Promise<{ menus: MenuItem[]; source: AiSource }> {
  const out = await ask(
    MenuSchema,
    `${placeContext(place)}\n\n위 리뷰를 바탕으로 이 가게에서 처음 온 여행자에게 추천할 메뉴 3개를 골라 줘.`,
  );
  if (out && out.menus.length >= 3) return { menus: out.menus.slice(0, 3), source: 'claude' };
  return { menus: mockMenus(place), source: 'mock' };
}

const OrderSchema = z.object({
  lines: z
    .array(z.object({ speaker: z.enum(['avatar', 'staff']), text: z.string().describe('한 줄 대사, 50자 이내') }))
    .describe('가게 직원(staff)과 아바타(avatar)가 번갈아 말하는 4~6줄 주문 대화. 직원이 먼저 인사한다.'),
});

export async function generateOrder(
  place: Place,
  menu: MenuItem,
  avatarName: string,
): Promise<{ lines: OrderLine[]; source: AiSource }> {
  const out = await ask(
    OrderSchema,
    `${placeContext(place)}\n\n아바타 이름: ${avatarName} (밝고 다정한 반말 섞인 존댓말)\n주문할 메뉴: ${menu.name} (${menu.price})\n` +
      '가게에 들어가 자리에 앉고 이 메뉴를 주문하는 짧은 대화를 만들어 줘. 일본 가게면 직원 첫 인사에 일본어 한마디를 섞어도 좋아.',
  );
  if (out && out.lines.length >= 2) return { lines: out.lines.slice(0, 6), source: 'claude' };
  return { lines: mockOrder(place, menu, avatarName), source: 'mock' };
}

const DiarySchema = z.object({
  title: z.string().describe('일기 제목, 20자 이내'),
  taste: z.number().int().min(1).max(5).describe('맛 점수 1~5'),
  diary: z.string().describe('아바타가 쓰는 한 줄 여행 일기, 반말, 70자 이내'),
  mood: z.enum(['happy', 'wow', 'cozy', 'full']),
});

export async function generateDiary(
  place: Place,
  menu: MenuItem,
): Promise<{ diary: DiaryResult; source: AiSource }> {
  const out = await ask(
    DiarySchema,
    `${placeContext(place)}\n\n아바타가 방금 ${menu.name}(${menu.description})을(를) 다 먹었어. ` +
      '리뷰에 나온 맛의 특징을 살려 맛 평가와 한 줄 여행 일기를 써 줘.',
  );
  if (out) return { diary: { ...out, taste: Math.min(5, Math.max(1, Math.round(out.taste))) }, source: 'claude' };
  return { diary: mockDiary(place, menu), source: 'mock' };
}
