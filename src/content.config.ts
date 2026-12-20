import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { ACCESS, COST, EQUIPMENT, KINDS, PROVINCES, SOCIALS, STATUSES } from './lib/taxonomy';

const keys = <T extends Record<string, string>>(o: T) => Object.keys(o) as [keyof T & string, ...(keyof T & string)[]];

const spaces = defineCollection({
  // One markdown file per space: src/content/spaces/<province>/<slug>.md
  loader: glob({ base: './src/content/spaces', pattern: '**/*.md' }),
  schema: z.object({
    name: z.string().min(2),
    kinds: z.array(z.enum(keys(KINDS))).min(1),
    status: z.enum(keys(STATUSES)).default('unverified'),
    status_note: z.string().optional(),
    province: z.enum(keys(PROVINCES)),
    city: z.string().optional(),
    region: z.string().optional(),
    address: z.string().optional(),
    geo: z.object({ lat: z.number().min(41).max(84), lng: z.number().min(-142).max(-52) }).optional(),
    // 'address' = geocoded from the street address, 'city' = city centre only
    geo_precision: z.enum(['address', 'city']).optional(),
    website: z.url().optional(),
    socials: z.partialRecord(z.enum(SOCIALS), z.url()).default({}),
    contact: z.url().optional(),
    access: z.array(z.enum(keys(ACCESS))).default([]),
    cost: z.enum(keys(COST)).optional(),
    open_night: z.string().optional(),
    equipment: z.array(z.enum(keys(EQUIPMENT))).default([]),
    languages: z.array(z.enum(['en', 'fr'])).default(['en']),
    founded: z.number().int().min(1900).max(2100).optional(),
    last_verified: z.coerce.date().optional(),
    verified_by: z.enum(['moderator', 'organizer']).optional(),
    claimed: z.boolean().default(false),
    added: z.coerce.date(),
    sources: z.array(z.url()).default([]),
    // Free tags beyond the ones worked out from the fields above, e.g. ["woodworking", "youth"]
    tags: z.array(z.string().min(2)).default([]),
    // A space we warn people away from. The card shows no address, website
    // or socials, only this link to alternatives.
    warning: z.object({ label: z.string(), url: z.url() }).optional(),
  }),
});

const resources = defineCollection({
  loader: glob({ base: './src/content/resources', pattern: '**/*.md' }),
  schema: z.object({
    title: z.string(),
    url: z.url().optional(),
    audience: z.enum(['organizers', 'visitors', 'everyone']),
    topic: z.enum(['starting-a-space', 'money', 'safety', 'running-a-space', 'network', 'visiting', 'learning']),
    provinces: z.array(z.enum(keys(PROVINCES))).default([]),
    last_verified: z.coerce.date().optional(),
  }),
});

export const collections = { spaces, resources };
