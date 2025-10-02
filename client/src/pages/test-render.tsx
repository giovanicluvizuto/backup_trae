export default function TestRender() {
  console.log('🧪 TestRender está sendo renderizado!');
  
  return (
    <div style={{
      minHeight: '100vh',
      background: 'linear-gradient(45deg, #ff6b6b, #4ecdc4)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      flexDirection: 'column',
      color: 'white',
      fontSize: '24px',
      fontWeight: 'bold',
      textAlign: 'center',
      padding: '20px'
    }}>
      <h1>🧪 TESTE DE RENDERIZAÇÃO</h1>
      <p>Se você está vendo isso, o React está funcionando!</p>
      <p>Hora atual: {new Date().toLocaleTimeString()}</p>
      <button 
        onClick={() => alert('Botão funcionando!')}
        style={{
          padding: '10px 20px',
          fontSize: '18px',
          background: 'white',
          color: '#333',
          border: 'none',
          borderRadius: '5px',
          cursor: 'pointer',
          marginTop: '20px'
        }}
      >
        Clique aqui para testar
      </button>
    </div>
  );
}