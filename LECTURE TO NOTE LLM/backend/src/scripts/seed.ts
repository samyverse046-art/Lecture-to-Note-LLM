import { createSession, saveSession } from '../services/storage/SessionStore';
import { storage } from '../services/storage/StorageProvider';
import { DEFAULT_SESSION_SETTINGS } from '@lecture-to-note/shared';

const demos = [
  {
    title: 'Computer Networks',
    contentType: 'pdf' as const,
    topics: ['OSI Model', 'TCP/IP', 'Routing', 'HTTP'],
    notes: `# Computer Networks

## 1. Overview
An introduction to how devices communicate across networks using layered protocols.

## 2. Learning Objectives
- Understand the OSI and TCP/IP models
- Explain routing and switching basics
- Describe HTTP request/response flow

## 3. Main Topics
1. Network models
2. Addressing
3. Transport protocols
4. Application layer

## 5. Important Definitions
- **Latency**: Delay before a transfer of data begins
- **Bandwidth**: Maximum data transfer rate of a network

## 11. Quick Revision
OSI has 7 layers; TCP/IP has 4. TCP is reliable; UDP is faster but unreliable.`,
  },
  {
    title: 'Artificial Intelligence',
    contentType: 'text' as const,
    topics: ['Search', 'ML Basics', 'Neural Nets'],
    notes: `# Artificial Intelligence

## 1. Overview
AI studies how machines can perform tasks that typically require human intelligence.

## 3. Main Topics
- Problem solving and search
- Supervised learning
- Neural networks

## 5. Important Definitions
- **Agent**: An entity that perceives and acts
- **Model**: A function learned from data`,
  },
  {
    title: 'Database Management System',
    contentType: 'docx' as const,
    topics: ['ER Model', 'Normalization', 'SQL', 'Transactions'],
    notes: `# Database Management System

## 1. Overview
DBMS stores, organizes, and retrieves structured data reliably.

## 3. Main Topics
- ER modeling
- Normalization (1NF–BCNF)
- SQL queries
- ACID transactions

## 5. Important Definitions
- **Primary Key**: Unique identifier for a row
- **Foreign Key**: Reference to a primary key in another table
- **Normalization**: Process of organizing data to reduce redundancy`,
  },
  {
    title: 'Physics',
    contentType: 'audio' as const,
    topics: ['Newton Laws', 'Work Energy', 'Momentum'],
    notes: `# Physics — Mechanics

## 1. Overview
Core mechanics concepts useful for school and competitive exams.

## 8. Formulas
- F = ma
- W = F·d
- p = mv`,
  },
  {
    title: 'Business Management',
    contentType: 'pdf' as const,
    topics: ['Planning', 'Organizing', 'Leadership', 'Control'],
    notes: `# Business Management

## 1. Overview
Management coordinates people and resources to achieve organizational goals.

## 3. Main Topics
- Planning
- Organizing
- Leading
- Controlling`,
  },
];

async function seed() {
  await storage.ensureDirs();
  for (const demo of demos) {
    const session = await createSession({
      title: demo.title,
      contentType: demo.contentType,
      settings: DEFAULT_SESSION_SETTINGS,
      processingStatus: 'complete',
      notes: demo.notes,
      sources: [
        {
          originalName: `${demo.title.replace(/\s+/g, '_')}_demo`,
          contentType: demo.contentType,
          status: 'processed_and_removed',
          uploadedAt: new Date().toISOString(),
          deletedAt: new Date().toISOString(),
        },
      ],
      knowledge: {
        extractedText: demo.notes,
        topics: demo.topics,
        subtopics: [],
        concepts: demo.topics,
        definitions: [],
        examples: [],
        formulas: [],
        questions: [],
        examPoints: demo.topics,
        chunks: demo.topics.map((t, i) => ({
          id: `demo-${i}`,
          content: `${t}: ${demo.notes.slice(0, 400)}`,
          topic: t,
        })),
        summary: `Demo session for ${demo.title}`,
      },
      chat: [
        {
          id: `demo-chat-${demo.title}`,
          role: 'assistant',
          content: `Welcome to the **${demo.title}** demo session. Ask me anything about these notes.`,
          createdAt: new Date().toISOString(),
          suggestedActions: ['Summarize', 'Create Questions', 'Make Flashcards'],
        },
      ],
      processingSteps: [
        { id: 'upload', label: 'File uploaded', status: 'complete', updatedAt: new Date().toISOString() },
        { id: 'extract', label: 'Content extracted', status: 'complete', updatedAt: new Date().toISOString() },
        { id: 'transcribe', label: 'Speech converted to text', status: 'complete', updatedAt: new Date().toISOString() },
        { id: 'clean', label: 'Transcript cleaned', status: 'complete', updatedAt: new Date().toISOString() },
        { id: 'analyze', label: 'Analyzing topics', status: 'complete', updatedAt: new Date().toISOString() },
        { id: 'notes', label: 'Generating notes', status: 'complete', updatedAt: new Date().toISOString() },
        { id: 'ready', label: 'Preparing study material', status: 'complete', updatedAt: new Date().toISOString() },
      ],
    });
    await saveSession(session);
    console.log('Seeded', session.title, session.id);
  }
}

seed().catch((e) => {
  console.error(e);
  process.exit(1);
});
