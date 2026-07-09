import { NextRequest, NextResponse } from 'next/server';

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  await context.params; // slug not needed for static holding page
  const html = `<!DOCTYPE html>
<html lang="nl">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Trouly - De mooiste trouwcadeaulijst van Nederland</title>
    <meta name="description" content="Maak jouw persoonlijke trouwcadeaulijst. Simpel, gratis en compleet Nederlands. Perfect voor jullie bruiloft!">
    <meta name="keywords" content="trouwlijst, cadeaulijst, bruiloft, trouwen, nederland, gratis">
    <link rel="icon" href="/favicon.ico" type="image/x-icon">
    <script src="https://cdn.tailwindcss.com"></script>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Inter:ital,opsz,wght@0,14..32,100..900;1,14..32,100..900&display=swap" rel="stylesheet">
    <style>
        body { font-family: 'Inter', sans-serif; }
    </style>
</head>
<body class="antialiased min-h-screen">
    <div class="h-screen bg-cover bg-center relative"
         style="background-image: linear-gradient(rgba(0, 0, 0, 0.4), rgba(0, 0, 0, 0.4)), url('https://images.unsplash.com/photo-1519741497674-611481863552?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=2070&q=80');">

        <!-- Logo in top-left -->
        <div class="absolute top-0 left-0 p-6 z-10">
            <a href="/" class="flex items-center space-x-2 text-white hover:text-gray-200 transition-colors">
                <!-- Heart Icon SVG -->
                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="h-6 w-6 text-[#5E3C44]">
                    <path d="M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5"></path>
                </svg>
                <span class="font-bold text-xl">Trouly</span>
            </a>
        </div>

        <!-- Centered content -->
        <div class="flex items-center justify-center h-full">
            <div class="text-center px-6">
                <!-- Main title -->
                <h1 class="text-4xl md:text-5xl lg:text-6xl font-bold text-white mb-6"
                    style="text-shadow: 0 2px 4px rgba(0, 0, 0, 0.3);">
                    Onze liefdeslijst is nog in voorbereiding
                </h1>

                <!-- Subtitle -->
                <p class="text-lg md:text-xl text-gray-200 font-light">
                    (Nog even geduld — het wordt het wachten waard!)
                </p>
            </div>
        </div>
    </div>
</body>
</html>`;

  return new NextResponse(html, {
    headers: {
      'Content-Type': 'text/html',
    },
  });
}
