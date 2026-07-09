import { NextResponse } from 'next/server';
import { giftTemplates } from '@/data/templates';

// Optional: simple category inference similar to the templates page
function inferCategory(title?: string, description?: string): string {
  const txt = `${title || ''} ${description || ''}`.toLowerCase();
  const has = (...keys: string[]) => keys.some((k) => txt.includes(k));
  if (has('donatie','donation')) return 'donation';
  if (has('fonds','fund','potje','huwelijksreis','reisfonds','spaargeld','honeymoon')) return 'funds';
  if (has('restaurant','diner','lunch','ontbijt','brunch','culinair','fine dining','eten','dining')) return 'dining';
  if (has('spa','massage','wellness','sauna','ontspanning','relax')) return 'relaxation';
  if (has('hotel','resort','airbnb','overnachting','verblijf','suite','stays')) return 'stays';
  if (has('vlucht','vluchten','vliegen','ticket','trein','bus','vervoer','auto','huurauto','rental car','ferry','boot','transport')) return 'transport';
  if (has('strand','beach','berg','bergen','mountain','forest','bos','natuur','meer ','lake ','park','nature')) return 'nature';
  if (has('romantisch','romance','liefde','love','date','romantic')) return 'romance';
  if (has('museum','concert','theater','opera','cultureel','cultural','kunst','art','galerie','gallery','film','bioscoop','cinema')) return 'cultural';
  if (has('huis','home','keuken','kitchen','apparaat','appliance','servies','pannen','bed','beddengoed','linnen','handdoek','towel','bestek','vaas','meubel','furniture','essentials')) return 'essentials';
  if (has('avontuur','adventure','ballon','ballonvaart','paraglide','paragliding','duik','duiken','ski','snowboard','safari','trekking','hike','wandelen','road trip','zipline')) return 'adventure';
  if (has('workshop','proeverij','wijnproeverij','les','cursus','ervaring','experience','kookworkshop','kook','cooking class','schilder','painting','activity','activiteiten')) return 'activities';
  return 'activities';
}

export async function GET() {
  // Prepare flattened export with normalized category suggestion
  const data = giftTemplates.map((t) => ({
    id: t.id,
    title: t.title,
    description: t.description,
    category: t.category,
    suggested_category: (!t.category || t.category === 'donation') ? inferCategory(t.title, t.description) : t.category,
    price: t.price ?? null,
    image_url: t.image_url,
  }));
  return NextResponse.json(data, { status: 200 });
}

