import type { NextRequest } from 'next/server';
import dayjs from '@calcom/dayjs';
import advancedFormat from 'dayjs/plugin/advancedFormat';
import { z } from 'zod';

import { ZGetRetellLLMSchema } from '@calcom/features/calAIPhone/zod-utils';
import type { TGetRetellLLMSchema } from '@calcom/features/calAIPhone/zod-utils';
import { getAvailableSlotsService } from '@calcom/features/di/containers/AvailableSlots';
import { fetcher } from '@calcom/lib/retellAIFetcher';
import prisma from '@calcom/prisma';

dayjs.extend(advancedFormat);

const schema = z.object({
  llm_id: z.string(),
  from_number: z.string(),
  to_number: z.string(),
});

/** Helper to extract eventTypeId and timezone from a Retell LLM payload. */
export const getEventTypeIdFromRetellLLM = (
  retellLLM: TGetRetellLLMSchema
): { eventTypeId: number | undefined; timezone: string | undefined } => {
  const { general_tools, states } = retellLLM;

  const generalTool = general_tools.find((tool) => tool.event_type_id && tool.timezone);
  if (generalTool) {
    return { eventTypeId: generalTool.event_type_id, timezone: generalTool.timezone };
  }

  if (states) {
    for (const state of states) {
      const tool = state.tools.find((tool) => tool.event_type_id && tool.timezone);
      if (tool) {
        return { eventTypeId: tool.event_type_id, timezone: tool.timezone };
      }
    }
  }

  return { eventTypeId: undefined, timezone: undefined };
};

export async function POST(req: NextRequest) {
  // Parse JSON body
  let bodyData: any;
  try {
    bodyData = await req.json();
  } catch (e) {
    return new Response(JSON.stringify({ message: 'Invalid JSON' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const response = schema.safeParse(bodyData);
  if (!response.success) {
    return new Response(JSON.stringify({ message: 'Invalid Payload' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const { llm_id } = response.data;

  // Fetch Retell LLM data and parse
  const retellLLM = await fetcher(`/get-retell-llm/${llm_id}`).then(ZGetRetellLLMSchema.parse);

  const { eventTypeId, timezone } = getEventTypeIdFromRetellLLM(retellLLM);
  if (!eventTypeId || !timezone) {
    return new Response(JSON.stringify({ message: 'eventTypeId or Timezone not found' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const eventType = await prisma.eventType.findUnique({
    where: { id: eventTypeId },
    select: {
      id: true,
      teamId: true,
      team: { select: { parent: { select: { slug: true } } } },
    },
  });

  if (!eventType) {
    return new Response(JSON.stringify({ message: 'eventType not found id' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const now = dayjs();
  const startTime = now.startOf('month').toISOString();
  const endTime = now.add(2, 'month').endOf('month').toISOString();
  const orgSlug = eventType?.team?.parent?.slug ?? null;
  const availableSlotsService = getAvailableSlotsService();

  const availableSlots = await availableSlotsService.getAvailableSlots({
    input: {
      startTime,
      endTime,
      eventTypeId,
      isTeamEvent: !!eventType?.teamId,
      orgSlug,
    },
  });

  const firstAvailableDate = Object.keys(availableSlots.slots)[0];
  const firstSlot = availableSlots?.slots?.[firstAvailableDate]?.[0]?.time;

  const result = {
    next_available: firstSlot
      ? dayjs.utc(firstSlot).tz(timezone).format(`dddd [the] Do [at] h:mma [${timezone} timezone]`)
      : undefined,
  };

  return new Response(JSON.stringify(result), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}
