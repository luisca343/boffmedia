import { Injectable, UseInterceptors } from '@nestjs/common';
import { Context, Options, SlashCommand, SlashCommandContext } from 'necord';
import { setVoice } from '@/discord/_util/audio';
import { CommandsService } from '@/discord/_commands/commands.service';
import { SetVozDto } from './setVoz.dto';
import { SetVozAutocompleteInterceptor } from './setVoz.interceptor';
import { DISCORD_VOICE_GUILDS } from '../../../_main/discord.config';

@Injectable()
export class SetVozCommand {
  constructor(private readonly service: CommandsService) {}

  @UseInterceptors(SetVozAutocompleteInterceptor)
  @SlashCommand({
    name: 'setvoz',
    description: 'Cambiar la voz del bot',
    guilds: DISCORD_VOICE_GUILDS,
  })
  public async onSetVoz(
    @Context() [interaction]: SlashCommandContext,
    @Options() { voz }: SetVozDto,
  ) {
    const voice = await setVoice(this.service, interaction.user, voz);
    await interaction.reply(
      voice
        ? `Voz cambiada a ${voice}`
        : 'No conozco esa voz. Elige una de la lista que sale al escribir.',
    );
  }
}
