
'use client';

import { useState } from 'react';

export default function AdminPage() {
  const [key, setKey] = useState('');
  const [name, setName] = useState('테스트유저');
  const [room, setRoom] = useState('main');
  const [result, setResult] = useState('관리자 인증키와 유저 이름을 입력하세요.');
  const [loading, setLoading] = useState(false);

  async function run(action: string) {
    if (!key.trim()) {
      setResult('관리자 인증키를 입력해 주세요.');
      return;
    }

    setLoading(true);
    setResult('처리 중...');

    try {
      const response = await fetch('/api/admin/test', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-key': key,
        },
        body: JSON.stringify({
          action,
          displayName: name.trim() || '테스트유저',
          room,
        }),
      });

      const data = await response.json();
      setResult(data.message || '응답이 없습니다.');
    } catch {
      setResult('서버 연결에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  }

  const buttons = [
    { action: 'catch', label: '🎣 낚시하기' },
    { action: 'sell', label: '💰 물고기 판매' },
    { action: 'me', label: '🎒 내 정보' },
    { action: 'collection', label: '📖 도감 확인' },
    { action: 'leaderboard', label: '🏆 전체 랭킹' },
  ];

  const searchButtons = [
    { action: 'searchPlayers', label: '🔎 실제 계정 검색' },
  ];

  const pointButtons = [
    { action: 'addRealPoints', label: 'LUBXX 실제 계정 10,000P 지급' },
  ];

  const rodButtons = [
    { action: 'rodNormal', label: '일반 낚싯대 지급' },
    { action: 'rodRare', label: '희귀 낚싯대 지급' },
    { action: 'rodHero', label: '영웅 낚싯대 지급' },
    { action: 'rodLegendary', label: '전설 낚싯대 지급' },
  ];

  const roomNames: Record<string, string> = {
    main: '내 채널',
    staff1: '직원 1',
    staff2: '직원 2',
    staff3: '직원 3',
  };

  return (
    <main style={{
      maxWidth: 650,
      margin: '40px auto',
      padding: 24,
      fontFamily: 'sans-serif',
      color: '#172033',
    }}>
      <h1>🎣 Night Fishing 관리자</h1>

      <p style={{ color: '#64748b' }}>
        유튜브 라이브 없이 낚시 게임을 테스트할 수 있습니다.
      </p>

      <section style={{
        background: '#f1f5f9',
        padding: 20,
        borderRadius: 12,
        marginTop: 24,
      }}>
        <label>관리자 인증키</label>
        <input
          type="password"
          value={key}
          onChange={(e) => setKey(e.target.value)}
          placeholder="ADMIN_TEST_KEY 입력"
          autoComplete="off"
          style={inputStyle}
        />

        <label>테스트 채널 선택</label>
        <select
          value={room}
          onChange={(e) => setRoom(e.target.value)}
          style={inputStyle}
        >
          <option value="main">내 채널 (main)</option>
          <option value="staff1">직원 1 (staff1)</option>
          <option value="staff2">직원 2 (staff2)</option>
          <option value="staff3">직원 3 (staff3)</option>
        </select>

        <label>테스트 유저 이름</label>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="테스트유저"
          style={inputStyle}
        />

        <p style={{ color: '#475569', fontSize: 13 }}>
          현재 선택: {roomNames[room]}
        </p>
      </section>

      <h2 style={{ marginTop: 28 }}>게임 기능 테스트</h2>

      <div style={{
        display: 'grid',
        gridTemplateColumns: '1fr 1fr',
        gap: 10,
      }}>
        {buttons.map((button) => (
          <button
            key={button.action}
            disabled={loading}
            onClick={() => run(button.action)}
            style={buttonStyle}
          >
            {button.label}
          </button>
        ))}
      </div>

      <h2 style={{ marginTop: 28 }}>🔎 실제 계정 검색</h2>
      <button
        disabled={loading}
        onClick={() => run('searchPlayers')}
        style={{ ...buttonStyle, width: '100%', background: '#2563eb' }}
      >
        🔎 입력한 닉네임으로 실제 계정 검색
      </button>

      <h2 style={{ marginTop: 28 }}>💰 실제 계정 포인트 지급</h2>
      <div style={{
        display: 'grid',
        gridTemplateColumns: '1fr',
        gap: 10,
      }}>
        {pointButtons.map((button) => (
          <button
            key={button.action}
            disabled={loading || name.trim().replace(/^@/, '').toLowerCase() !== 'lubxx' || room !== 'main'}
            onClick={() => run(button.action)}
            style={{ ...buttonStyle, background: '#0f766e' }}
          >
            {button.label}
          </button>
        ))}
      </div>

      <h2 style={{ marginTop: 28 }}>🎣 낚싯대 지급 테스트</h2>

      <div style={{
        display: 'grid',
        gridTemplateColumns: '1fr 1fr',
        gap: 10,
      }}>
        {rodButtons.map((button) => (
          <button
            key={button.action}
            disabled={loading}
            onClick={() => run(button.action)}
            style={{
              ...buttonStyle,
              background: '#7c3aed',
            }}
          >
            🎁 {button.label}
          </button>
        ))}
      </div>

      <section style={{
        marginTop: 24,
        padding: 20,
        background: '#0f172a',
        color: 'white',
        borderRadius: 12,
        minHeight: 100,
      }}>
        <strong>실행 결과</strong>
        <p style={{ whiteSpace: 'pre-wrap', lineHeight: 1.7 }}>
          {loading ? '처리 중...' : result}
        </p>
      </section>
    </main>
  );
}

const inputStyle = {
  display: 'block',
  width: '100%',
  boxSizing: 'border-box' as const,
  padding: 12,
  marginTop: 8,
  marginBottom: 18,
  border: '1px solid #cbd5e1',
  borderRadius: 8,
  fontSize: 15,
};

const buttonStyle = {
  padding: 16,
  border: 'none',
  borderRadius: 10,
  background: '#1e293b',
  color: 'white',
  fontSize: 15,
  fontWeight: 'bold' as const,
  cursor: 'pointer',
};
