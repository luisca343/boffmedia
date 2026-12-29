import {describe,expect,it} from "vitest"
import {compatible,delta,parseProfile,quickProfiles,shared} from "./profileModel"
import type {PlayerProfileView} from "../../runtime"
import {profilesEs,profilesEn} from "../../i18n/playerProfiles"
import catalog from "../../../src-tauri/src/player_profiles.json"

const view: PlayerProfileView = {
  revision:"test",undo:null,recommendation:null,
  options:{video:["equilibrado","rendimiento","120","calidad"],memoria:["8","12"]},
  current:{video:"120",memoria:"12"},
}
describe("player profiles",()=>{
  it("uses only compatible options and removes machine settings from exports",()=>{
    expect(quickProfiles(view)).toHaveLength(4)
    expect(shared(view.current,view)).toEqual({version:1,choices:{video:"120"}})
    expect(compatible({camara:"natural"},view)).toEqual({})
    expect(delta(view.current,{...view.current,video:"calidad"})).toEqual({video:"calidad"})
  })
  it("transfers compatible choices without changing an unrelated pack",()=>{
    const raw=JSON.stringify({version:1,choices:{camara:"natural",rendimiento:"120"}})
    expect(parseProfile(raw,view)).toEqual({choices:{video:"120"},skipped:1})
    for(const bad of [{java:"zgc"},{video:"wrong"},{memoria:"8"},{path:"file"},{video:["120"]}]){
      expect(()=>parseProfile(JSON.stringify({version:1,choices:bad}),view)).toThrow()
    }
    expect(()=>parseProfile('{"version":2,"choices":{"video":"120"}}',view)).toThrow()
  })
  it("labels every recipe and every choice in both languages",()=>{
    for(const lang of [profilesEs,profilesEn]){
      for(const [category,spec] of Object.entries(catalog)){
        expect(lang).toHaveProperty(category)
        for(const value of Object.keys(spec.choices)) expect(lang).toHaveProperty("value_"+value)
        for(const values of Object.values(spec.choices)) expect(values).toHaveLength(spec.fields.length)
      }
    }
    expect(Object.keys(profilesEn).sort()).toEqual(Object.keys(profilesEs).sort())
  })
})
