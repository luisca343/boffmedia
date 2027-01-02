import { expect, it } from "vitest"
import { options, type Frame, type Section } from "./model"

function cmds(section: Section, frame: Frame) { return options(section,frame).map(a => a.cmd) }
const job = {id:"x",parcel:"a",origin:"a",destination:"b",step:"TRANSIT",ready:false,minutes:1,metres:4,gross:2,last:"",pending:false}
const price = {model:"wailord",fee:2,deposit:8,extension:1,maximum:20,fuel:1000}
const offer = {price,id:"q",bay:"b",capacity:{},expires:200}
const contract = {id:"c",price,location:"b",state:"ACTIVE",until:900,arrival:0,extending:false,claimUntil:0}
it("does not deliver on a detour or while pending",()=>{
  expect(cmds("parcel",{job,route:"DETOUR"})).toEqual(["detour:x","return:x","history"])
  expect(cmds("parcel",{job:{...job,pending:true},route:"VALID"})).toEqual(["history"])
  expect(cmds("parcel",{job,route:"VALID"})).toContain("unload:x")
})
it("binds cargo changes to the card revision",()=>{
  expect(cmds("freight",{state:"READY",id:"a",version:0})).toEqual(["freight:load:a:0","freight:cancel:a:0"])
  expect(cmds("freight",{state:"WAIT",id:"a",version:2})).toEqual(["freight:cancel:a:2"])
})
it("uses the actual actions available to this bus driver",()=>{
  expect(cmds("bus",{actions:{"go:p:3":"Salir"}})).toEqual(["bus:go:p:3"])
  expect(cmds("bus",{})).toEqual([])
})
it("opens a preview form before private publication",()=>{
  expect(cmds("private",{actions:{new:"Crear"}})).toEqual(["private:form"])
})
it("only signs a current offer after balance is returned",()=>{
  expect(cmds("rent",{offer,now:100})).not.toContain("rent:sign:q")
  expect(cmds("rent",{offer,now:200,balance:10})).not.toContain("rent:sign:q")
  expect(options("rent",{offer,now:199,balance:10})).toContainEqual({cmd:"rent:sign:q",label:"sign",amount:10})
})
it("binds extensions to the original expiry and excludes storage",()=>{
  expect(cmds("rent",{contract,now:599})).not.toContain("rent:extend:c:900")
  expect(cmds("rent",{contract,now:600})).toContain("rent:extend:c:900")
  expect(cmds("rent",{contract:{...contract,arrival:1},now:601})).toEqual(["rent:return:c","rent:overflow:c","rent:land"])
})

it("offers only Vespiquen for the land pilot and keeps the normal fleet by default",()=>{
  expect(options("rent",{},true).map(a=>a.cmd)).toEqual(["rent:quote:vespiquen"])
  expect(cmds("rent",{})).toContain("rent:quote:wailord")
  const vespiquen = {...offer,price:{...price,model:"vespiquen",fee:80,deposit:100}}
  expect(options("rent",{offer:vespiquen,now:100,balance:180},true)).toContainEqual({cmd:"rent:sign:q",label:"sign",amount:180})
})
