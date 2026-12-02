import React, { useEffect, useState } from 'react';
import { MessageSquare } from 'lucide-react';
import { OverlayCard } from '../../components/OverlayCard';
import type { WidgetProps } from '../types';

interface ChatMsg {
  id: string;
  user: string;
  color: string;
  text: string;
  time: string;
}

const DEMO_MESSAGES: ChatMsg[] = [
  { id: '1', user: 'SimRacerFR', color: '#38bdf8', text: 'Super rythme dans le Raidillon !', time: '21:14' },
  { id: '2', user: 'GT3_Alex', color: '#22c55e', text: 'Attention au trafic GTP qui revient derrière', time: '21:15' },
  { id: '3', user: 'PitWallPro', color: '#f59e0b', text: 'Fenêtre pit dans 3 tours, tiens bon !', time: '21:16' },
];

export const TwitchChatWidget: React.FC<WidgetProps> = ({ config, widgetConfig }) => {
  const s = widgetConfig.settings;
  const channel = config.settings.twitchChannel.trim().toLowerCase().replace(/^#/, '');
  const maxMessages = Number(s.maxMessages ?? 25);
  const showTimestamps = s.showTimestamps !== false;
  const fontSize = String(s.fontSize ?? 'sm');
  const textSizeClass =
    fontSize === 'lg' ? 'text-sm' : fontSize === 'md' ? 'text-xs' : 'text-[11px]';

  const [messages, setMessages] = useState<ChatMsg[]>(DEMO_MESSAGES);
  const [status, setStatus] = useState<'demo' | 'connecting' | 'connected'>('demo');

  useEffect(() => {
    if (!channel) {
      setMessages(DEMO_MESSAGES);
      setStatus('demo');
      return;
    }

    let ws: WebSocket | null = null;
    let closed = false;
    setStatus('connecting');
    setMessages([]);

    try {
      ws = new WebSocket('wss://irc-ws.chat.twitch.tv:443');
      ws.onopen = () => {
        if (closed || !ws) return;
        const anon = `justinfan${Math.floor(10000 + Math.random() * 89999)}`;
        ws.send('CAP REQ :twitch.tv/tags');
        ws.send('PASS SCHMOOPIIE');
        ws.send(`NICK ${anon}`);
        ws.send(`JOIN #${channel}`);
        setStatus('connected');
      };

      ws.onmessage = (event) => {
        const lines = String(event.data).split('\r\n');
        for (const line of lines) {
          if (line.startsWith('PING')) {
            ws?.send('PONG :tmi.twitch.tv');
            continue;
          }
          if (!line.includes('PRIVMSG')) continue;
          const colorMatch = line.match(/color=(#[0-9a-fA-F]{6})/);
          const nameMatch = line.match(/display-name=([^;]+)/);
          const msgMatch = line.match(/PRIVMSG #[^ ]+ :(.*)$/);
          if (msgMatch) {
            const now = new Date();
            const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(
              now.getMinutes()
            ).padStart(2, '0')}`;
            const entry: ChatMsg = {
              id: `${Date.now()}-${Math.random()}`,
              user: nameMatch?.[1] || 'Viewer',
              color: colorMatch?.[1] || '#a855f7',
              text: msgMatch[1],
              time: hhmm,
            };
            setMessages((prev) => [...prev.slice(-(maxMessages - 1)), entry]);
          }
        }
      };

      ws.onerror = () => {
        if (!closed) setStatus('demo');
      };
    } catch {
      setStatus('demo');
    }

    return () => {
      closed = true;
      ws?.close();
    };
  }, [channel, maxMessages]);

  return (
    <OverlayCard
      title={channel ? `Twitch · #${channel}` : 'Twitch Chat'}
      badge={
        <span className="flex items-center gap-1 text-[10px] font-mono text-purple-300">
          <MessageSquare className="w-3 h-3" />
          {status === 'connected' ? 'LIVE' : status === 'connecting' ? '...' : 'DEMO'}
        </span>
      }
    >
      <div className={`h-full flex flex-col justify-end gap-1.5 overflow-y-auto ${textSizeClass}`}>
        {messages.map((m) => (
          <div key={m.id} className="leading-snug break-words">
            {showTimestamps && (
              <span className="text-[10px] font-mono text-slate-500 mr-1.5">{m.time}</span>
            )}
            <span className="font-bold mr-1.5" style={{ color: m.color }}>
              {m.user}:
            </span>
            <span className="text-slate-100">{m.text}</span>
          </div>
        ))}
      </div>
    </OverlayCard>
  );
};
