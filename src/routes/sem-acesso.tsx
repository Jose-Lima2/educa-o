import { Button } from '@/components/ui/button'
import { supabase } from '@/lib/supabase'

export default function SemAcesso() {
  return (
    <main className="bg-background grid min-h-svh place-items-center p-6">
      <div className="cartao max-w-md p-8 text-center">
        <h1 className="text-xl font-semibold">Seu acesso ainda não foi liberado</h1>
        <p className="mt-2 text-muted-foreground">Sua conta existe, mas ainda não está vinculada a um município ou papel. Peça à gerente de ensino do seu município para concluir o convite.</p>
        <Button className="mt-6" variant="outline" onClick={() => supabase.auth.signOut().then(() => location.assign('/login'))}>Sair</Button>
      </div>
    </main>
  )
}
