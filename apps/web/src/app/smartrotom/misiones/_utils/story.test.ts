import { describe, expect, it } from "vitest"
import { FIXTURE_QUESTS } from "./fixtures"
import { availableActions } from "./actions"
import { currentStage, groupStory } from "./story"
import type { QuestData } from "../_types"

const row = (id:number, status:string, name:string):QuestData => ({
  ...FIXTURE_QUESTS[0], id, name, status:status as QuestData["status"], logText:"Pregunta en el muelle",
  completeText:"hidden", nextQuest:id+1,
})
describe("one story per player",()=>{
  it("uses only played titles and preserves the id for actions",()=>{
    const old = row(10010,"COMPLETED","La jaula")
    const now = row(10011,"ACTIVE","Semillas")
    const input=[now,row(10012,"LOCKED","hidden"),old,row(77,"ACTIVE","Otra")]
    const result=groupStory(input)
    expect(result).toHaveLength(2)
    expect(result[0]).toMatchObject({id:10011,storyHistory:["La jaula"],nextQuest:-1,completeText:"",rewards:[]})
    expect(groupStory(result)).toEqual(result)
    expect(currentStage(10010,result)).toBe(10011)
    expect(currentStage(77,result)).toBe(77)
    expect(input[0].name).toBe("Semillas")
  })
  it("keeps the last instruction until the next step loads",()=>{
    expect(groupStory([row(10010,"COMPLETED","Jaula")])[0]).toMatchObject({
      status:"ACTIVE",storyTransition:true,storyHistory:[],objectives:[],logText:"Pregunta en el muelle",
    })
    expect(availableActions(groupStory([row(10010,"COMPLETED","Jaula")])[0]).abandon).toBe(false)
    expect(groupStory([])).toEqual([])
  })
  it("archives the final step without revealing a receipt",()=>{
    expect(groupStory([row(10017,"COMPLETED","Final")])[0]).toMatchObject({
      status:"COMPLETED",storyHistory:["Final"],rewards:[],
    })
    expect(groupStory([row(10010,"LOCKED","hidden")])).toEqual([])
  })
})
