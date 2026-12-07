import { tool } from '@langchain/core/tools';
import { z } from 'zod';
import { findUniversityInformation, TOPICS } from './universityInfo.js';

export const universityInfoTool = tool(
  ({ topic }) => {
    const match = findUniversityInformation(topic);
    console.log(
      `[tool] get_university_information topic=${JSON.stringify(topic)} -> ${match ? match.topic : 'not found'}`,
    );

    if (!match) {
      return `No information found for "${topic}". Available topics: ${TOPICS.join(', ')}.`;
    }
    return `${match.topic}: ${match.information}`;
  },
  {
    name: 'get_university_information',
    description:
      'Look up the official university policy for one topic. Use it for any question about attendance, examinations, fees, library hours, assignments or scholarships. Call once per topic.',
    schema: z.object({
      topic: z
        .string()
        .min(1)
        .describe('Policy topic to look up, for example "attendance", "examination", "fees", "library".'),
    }),
  },
);
