-- Migration: 002_chat_messages
-- Description: Adds persistence for AI chat conversations and messages

CREATE TABLE public.chat_conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS for chat conversations
ALTER TABLE public.chat_conversations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own conversations" 
  ON public.chat_conversations FOR SELECT 
  USING (auth.uid() = agent_id);

CREATE POLICY "Users can insert their own conversations" 
  ON public.chat_conversations FOR INSERT 
  WITH CHECK (auth.uid() = agent_id);

CREATE POLICY "Users can update their own conversations" 
  ON public.chat_conversations FOR UPDATE 
  USING (auth.uid() = agent_id);

CREATE POLICY "Users can delete their own conversations" 
  ON public.chat_conversations FOR DELETE 
  USING (auth.uid() = agent_id);


CREATE TABLE public.chat_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES public.chat_conversations(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'tool_use', 'tool_result')),
  content TEXT NOT NULL,
  tool_name TEXT,
  tool_input JSONB,
  tool_result JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS for chat messages
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view messages in their conversations" 
  ON public.chat_messages FOR SELECT 
  USING (
    conversation_id IN (
      SELECT id FROM public.chat_conversations WHERE agent_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert messages to their conversations" 
  ON public.chat_messages FOR INSERT 
  WITH CHECK (
    conversation_id IN (
      SELECT id FROM public.chat_conversations WHERE agent_id = auth.uid()
    )
  );
