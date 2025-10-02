export default function TestSimplePage() {
  return (
    <div className="min-h-screen bg-red-500 flex items-center justify-center">
      <div className="bg-white p-8 rounded-lg shadow-lg">
        <h1 className="text-2xl font-bold text-black mb-4">Teste Simples</h1>
        <p className="text-gray-700">Se você está vendo esta página, o React está funcionando!</p>
        <div className="mt-4 p-4 bg-blue-100 rounded">
          <p className="text-blue-800">✅ React renderizando</p>
          <p className="text-blue-800">✅ CSS funcionando</p>
          <p className="text-blue-800">✅ Tailwind funcionando</p>
        </div>
      </div>
    </div>
  );
}