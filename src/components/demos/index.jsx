import { ConcurrencyWalk } from './ConcurrencyWalk.jsx';
import { GcWalk } from './GcWalk.jsx';
import { MemoryWalk } from './MemoryWalk.jsx';
import { NormalizeWalk } from './NormalizeWalk.jsx';
import { React19Walk, ReactContextWalk, ReduxInternalsWalk, TerraformWalk, CloudformationWalk, AzureTemplatesWalk, SqlNosqlMigrationWalk, MonolithMicroservicesWalk, MicroservicesToMonolithWalk, NodeMicroWalk, NodeSecurityWalk, NodeDeployWalk, NodePerfWalk, NodeTestWalk, AuthNodeWalk, MiddlewareWalk, StreamWalk, PromiseWalk, FullstackWalk, ExpressWalk, NodeWalk, ReactPerfWalk, ReduxWalk, ReactHooksWalk, ReactWalk, TsWalk, JsAsyncWalk, JsWalk, AwsSecurityWalk, AwsNetworkWalk, AwsDatabaseWalk, AwsStorageWalk, AwsComputeWalk, AwsWalk, JenkinsWalk, GitlabWalk, CloudWalk, CicdWalk, DeployWalk, ExceptionWalk, ReflectionWalk, JvmWalk, MavenWalk, GradleWalk, CodingPatternWalk, DataStructureWalk, SortSearchWalk, CommunicationWalk, ResilienceWalk, DecompositionWalk, EventSourcingWalk, MicroserviceStateWalk, DevContainerWalk, MinikubeWalk, KindWalk, ComposeWalk, OpenShiftWalk, SpringMapWalk, RedisWalk, JavaGenericsWalk, JavaStringsWalk, KubernetesWalk, DockerWalk, JavaConcurrentCollectionsWalk, JavaStreamsWalk, JavaFunctionalWalk, JavaCollectionsWalk, SpringBoot3Walk, SpringReactiveWalk, SpringMsgWalk, SpringObsWalk, SpringAsyncWalk, RestApiWalk, SpringTestingWalk, SpringCloudWalk, SpringTxWalk, SpringMvcWalk, SpringJpaWalk, SpringAopWalk, SpringBootWalk, SpringCoreWalk, AcidWalk, SqlNosqlWalk, AuthWalk, CryptoWalk, DistributedWalk, OauthWalk, OidcWalk, JwtWalk, MessagingWalk, MicroserviceWalk, SagaWalk, SchedulerWalk, SecurityWalk } from './DesignWalk.jsx';
import { BadHash, FindTheBucket, LoseAKey, StayOrMove, WhoIsAsked } from './HashMapDemos.jsx';
import { SameProgram, WillItStart } from './JavaVersionDemos.jsx';
import { DispatchLab } from './DispatchLab.jsx';
import { OverloadLab } from './OverloadLab.jsx';
import { StockAttack } from './StockAttack.jsx';
import { BuildOrder } from './BuildOrder.jsx';
import { ClassExplosion } from './ClassExplosion.jsx';
import { AwsServiceMap, awsMapOf } from './AwsServiceMap.jsx';
import { BeTheModel } from './BeTheModel.jsx';
import { PromptWorkbench } from './PromptWorkbench.jsx';
import { OutageSim } from './OutageSim.jsx';
import { TemperatureLab } from './TemperatureLab.jsx';
import { ContextTank } from './ContextTank.jsx';
import { CostSim } from './CostSim.jsx';
import { SpotTheBadAnswer } from './SpotTheBadAnswer.jsx';
import { RepairSim } from './RepairSim.jsx';
import { StreamRace } from './StreamRace.jsx';
import { CacheEditor } from './CacheEditor.jsx';
import { SplitTheClass } from './SplitTheClass.jsx';
import { FindTheSwitches } from './FindTheSwitches.jsx';
import { SquareTrap } from './SquareTrap.jsx';
import { InterfaceSplitter } from './InterfaceSplitter.jsx';
import { PlugTheGateway } from './PlugTheGateway.jsx';
import { StrategySort } from './StrategySort.jsx';
import { ObserverBoard } from './ObserverBoard.jsx';
import { DecoratorStack } from './DecoratorStack.jsx';
import { ProxyTrap } from './ProxyTrap.jsx';
import { StateMachine } from './StateMachine.jsx';
import { PickThePattern } from './PickThePattern.jsx';
import { YouAreTheTool } from './YouAreTheTool.jsx';
import { ChooseTheTool } from './ChooseTheTool.jsx';
import { RoundTrips } from './RoundTrips.jsx';
import { ToolGuard } from './ToolGuard.jsx';
import { ClosedRoads } from './ClosedRoads.jsx';
import { LongRuns } from './LongRuns.jsx';
import { StopRules } from './StopRules.jsx';
import { AskFirst } from './AskFirst.jsx';
import { TwoCashiers, PullThePlug, LateCopies } from './AcidDemos.jsx';
import { AskTheStore, ShardKey, BreakTheTable, WhoOwnsIt } from './SqlDemos.jsx';
import { DualWrite, ShiftReads } from './StoreMoveDemos.jsx';
import { StaleOrSlow, SmallCache, Stampede } from './CacheDemos.jsx';
import { DoorCheck, LogOut } from './AuthDemos.jsx';
import { WhoCanOpen, OneLetter, CrackIt } from './CryptoDemos.jsx';
import { ForgeToken, BadTokens, GiveAccess, StealTheCode, WrongAppToken, OneLogin } from './TokenDemos.jsx';
import { TwiceDelivered, PoisonMessage, WaitOrNot, BreakTheClient } from './MessageDemos.jsx';
import { SlowService, RetryStorm, BreakerSwitch, LostEvent } from './FailureDemos.jsx';
import { CutTheCable, OverlapCopies, MoveTheKeys } from './ClusterDemos.jsx';
import { LongerChain, DrawBoundaries, TurnTheTap, ChangeTogether } from './SplitDemos.jsx';
import { ThreeClocks, OldLeader, ClaimJobs, OrderTheSaga } from './CoordinateDemos.jsx';
import { LostCart, PressTwice, ReplayEvents, LateView } from './StateDemos.jsx';
import { WhatPrints, LeakyPool, WrongBox, WhichListFits, TinyRunner, SameOrEqual, CopyCost } from './JavaLanguageDemos.jsx';
import { PickCollection, RemoveWhileLooping, PassTheRule, MaybeEmpty, LazyLine, OpenTheBoxes } from './JavaDataDemos.jsx';
import { SkipTheWork, ApiOrImplementation, HowFar, NearestWins } from './BuildDemos.jsx';
import { TwoThreads, LockKnot, FillThePool, CountTogether, FullQueue } from './ThreadDemos.jsx';
import { CutTheReference, DieYoung, PassACopy, StaleFlag, PickTheEvidence, FindTheThread, SortTheDump } from './JvmDemos.jsx';
import { FindThePair, StretchWindow, FewestCoins, GuessTheNumber, RaceTheSorts, KeepTheOrder } from './AlgorithmDemos.jsx';
import { GrowTheData, FillTheBuckets, ShapeTheTree, QueueOrStack } from './StructureDemos.jsx';
import { WireTheBeans, SharedBean, TakeItAway, StepBack, WhoWins, UpgradeToThree, NativeOrJvm } from './SpringCoreDemos.jsx';
import { ThroughTheProxy, OrderTheAdvice, CountTheQueries, ForgotToSave, WhatSurvives, CommitAnyway, SendARequest } from './SpringDataDemos.jsx';
import { StaleList, CrashInBetween, OneBadMessage, WrongKey, LeftBehind, AverageLies, LabelExplosion, WrongProbe, IdleAndFull } from './SpringOpsDemos.jsx';
import { CatchTheBug, CountTheContexts, TurnThePage, BothSave, FirstMatch, ForgedForm } from './SpringApiDemos.jsx';
import { LoopTrap, LostThis, UpTheChain, SharedInside, TypesAreGone, DoesItFit, ImpossibleStates } from './JsDemos.jsx';
import { FreezeThePage, GuessTheOrder, WaitTogether, WhereItLands, HarderOrder, ForgottenReturn } from './JsAsyncDemos.jsx';
import { AddThree, WhoseNote, StuckCounter, OldAnswer, MemoAlone } from './ReactDemos.jsx';
import { WhoWakesUp, SlowTyping, FirstVisit } from './ReactRenderDemos.jsx';
import { SilentChange, NewEveryTime, WhatIsNew, InTheMiddle } from './ReduxDemos.jsx';
import { ShowItNow, SkipTheForm } from './FullStackDemos.jsx';
import { FifthLogin, FillTheMemory, WhatStaysOpen, WillItAnswer, StackTheLayers, HowManyAtOnce, SleepyTest, StopTheServer } from './NodeDemos.jsx';
import { StolenToken, WhoIsACustomer, ClimbOut, InsideJob, OneSlowBox, NobodyWaits } from './NodeServiceDemos.jsx';
import { ReorderTheFile, RoomForTheRest, StartedNotReady, FindTheDatabase, OnMyMachine, WhenToRunIt } from './ContainerDemos.jsx';
import { KeepThemAlive, AskForRoom, NoWayIn, ImageIsMissing, NotAsRoot } from './ClusterToolDemos.jsx';
import { MergeLate, SameBox, DontWait, PassItOn, NineOClock, TwelveCopies, StarsAreThin, BadRelease, RenameTheColumn } from './DeliveryDemos.jsx';
import { LoseAZone, FollowTheLoad, BlastRadius, SwitchOneOff, BuyTheMix, ColdAndWarm } from './CloudDemos.jsx';
import { CheapestShelf, BendTheUrl, KillThePrimary, OneBusyPartition, CloseTheDoors, TheNatBill, OneNoWins, OpenTheEnvelope } from './CloudDataDemos.jsx';
import { ReadThePlan, SomebodyClicked, KeepTheData, SameTemplateAgain, NotInTheFile } from './TemplateDemos.jsx';

// every demo: the name in the lesson and its component
const CUSTOM = { 'react-19-walk': React19Walk, 'react-context-walk': ReactContextWalk, 'redux-internals-walk': ReduxInternalsWalk, 'terraform-walk': TerraformWalk, 'cloudformation-walk': CloudformationWalk, 'azure-templates-walk': AzureTemplatesWalk, 'sql-nosql-migration-walk': SqlNosqlMigrationWalk, 'monolith-microservices-walk': MonolithMicroservicesWalk, 'microservices-to-monolith-walk': MicroservicesToMonolithWalk, 'node-micro-walk': NodeMicroWalk, 'node-security-walk': NodeSecurityWalk, 'node-deploy-walk': NodeDeployWalk, 'node-perf-walk': NodePerfWalk, 'node-test-walk': NodeTestWalk, 'auth-node-walk': AuthNodeWalk, 'middleware-walk': MiddlewareWalk, 'stream-walk': StreamWalk, 'promise-walk': PromiseWalk, 'fullstack-walk': FullstackWalk, 'express-walk': ExpressWalk, 'node-walk': NodeWalk, 'react-perf-walk': ReactPerfWalk, 'redux-walk': ReduxWalk, 'react-hooks-walk': ReactHooksWalk, 'react-walk': ReactWalk, 'ts-walk': TsWalk, 'js-async-walk': JsAsyncWalk, 'js-walk': JsWalk, 'aws-security-walk': AwsSecurityWalk, 'aws-network-walk': AwsNetworkWalk, 'aws-database-walk': AwsDatabaseWalk, 'aws-storage-walk': AwsStorageWalk, 'aws-compute-walk': AwsComputeWalk, 'aws-walk': AwsWalk, 'jenkins-walk': JenkinsWalk, 'gitlab-walk': GitlabWalk, 'cloud-walk': CloudWalk, 'deploy-walk': DeployWalk, 'cicd-walk': CicdWalk, 'exception-walk': ExceptionWalk, 'reflection-walk': ReflectionWalk, 'jvm-walk': JvmWalk, 'maven-walk': MavenWalk, 'gradle-walk': GradleWalk, 'memory-walk': MemoryWalk, 'gc-walk': GcWalk, 'concurrency-walk': ConcurrencyWalk, 'crypto-walk': CryptoWalk, 'auth-walk': AuthWalk, 'oauth-walk': OauthWalk, 'oidc-walk': OidcWalk, 'jwt-walk': JwtWalk, 'security-walk': SecurityWalk, 'microservice-walk': MicroserviceWalk, 'saga-walk': SagaWalk, 'scheduler-walk': SchedulerWalk, 'messaging-walk': MessagingWalk, 'distributed-walk': DistributedWalk, 'acid-walk': AcidWalk, 'sqlnosql-walk': SqlNosqlWalk, 'coding-pattern-walk': CodingPatternWalk, 'data-structure-walk': DataStructureWalk, 'sort-search-walk': SortSearchWalk, 'communication-walk': CommunicationWalk, 'resilience-walk': ResilienceWalk, 'decomposition-walk': DecompositionWalk, 'event-sourcing-walk': EventSourcingWalk, 'microservice-state-walk': MicroserviceStateWalk, 'devcontainer-walk': DevContainerWalk, 'minikube-walk': MinikubeWalk, 'kind-walk': KindWalk, 'compose-walk': ComposeWalk, 'openshift-walk': OpenShiftWalk, 'spring-map-walk': SpringMapWalk, 'redis-walk': RedisWalk, 'java-generics-walk': JavaGenericsWalk, 'java-strings-walk': JavaStringsWalk, 'kubernetes-walk': KubernetesWalk, 'docker-walk': DockerWalk, 'java-concurrent-collections-walk': JavaConcurrentCollectionsWalk, 'java-streams-walk': JavaStreamsWalk, 'java-functional-walk': JavaFunctionalWalk, 'java-collections-walk': JavaCollectionsWalk, 'spring-boot3-walk': SpringBoot3Walk, 'spring-reactive-walk': SpringReactiveWalk, 'spring-msg-walk': SpringMsgWalk, 'spring-obs-walk': SpringObsWalk, 'spring-async-walk': SpringAsyncWalk, 'rest-api-walk': RestApiWalk, 'spring-testing-walk': SpringTestingWalk, 'spring-cloud-walk': SpringCloudWalk, 'spring-tx-walk': SpringTxWalk, 'spring-mvc-walk': SpringMvcWalk, 'spring-jpa-walk': SpringJpaWalk, 'spring-aop-walk': SpringAopWalk, 'spring-boot-walk': SpringBootWalk, 'spring-core-walk': SpringCoreWalk, 'normalize-walk': NormalizeWalk,  'find-the-bucket': FindTheBucket, 'who-is-asked': WhoIsAsked, 'bad-hash': BadHash, 'stay-or-move': StayOrMove, 'lose-a-key': LoseAKey, 'same-program': SameProgram, 'will-it-start': WillItStart, 'lose-a-zone': LoseAZone, 'follow-the-load': FollowTheLoad, 'blast-radius': BlastRadius, 'switch-one-off': SwitchOneOff, 'buy-the-mix': BuyTheMix, 'cold-and-warm': ColdAndWarm, 'cheapest-shelf': CheapestShelf, 'bend-the-url': BendTheUrl, 'kill-the-primary': KillThePrimary, 'one-busy-partition': OneBusyPartition, 'close-the-doors': CloseTheDoors, 'the-nat-bill': TheNatBill, 'one-no-wins': OneNoWins, 'open-the-envelope': OpenTheEnvelope, 'read-the-plan': ReadThePlan, 'somebody-clicked': SomebodyClicked, 'keep-the-data': KeepTheData, 'same-template-again': SameTemplateAgain, 'not-in-the-file': NotInTheFile, 'merge-late': MergeLate, 'same-box': SameBox, 'dont-wait': DontWait, 'pass-it-on': PassItOn, 'nine-oclock': NineOClock, 'twelve-copies': TwelveCopies, 'stars-are-thin': StarsAreThin, 'bad-release': BadRelease, 'rename-the-column': RenameTheColumn, 'reorder-the-file': ReorderTheFile, 'room-for-the-rest': RoomForTheRest, 'started-not-ready': StartedNotReady, 'find-the-database': FindTheDatabase, 'on-my-machine': OnMyMachine, 'when-to-run-it': WhenToRunIt, 'keep-them-alive': KeepThemAlive, 'ask-for-room': AskForRoom, 'no-way-in': NoWayIn, 'image-is-missing': ImageIsMissing, 'not-as-root': NotAsRoot, 'fifth-login': FifthLogin, 'fill-the-memory': FillTheMemory, 'what-stays-open': WhatStaysOpen, 'will-it-answer': WillItAnswer, 'stack-the-layers': StackTheLayers, 'how-many-at-once': HowManyAtOnce, 'sleepy-test': SleepyTest, 'stop-the-server': StopTheServer, 'stolen-token': StolenToken, 'who-is-a-customer': WhoIsACustomer, 'climb-out': ClimbOut, 'inside-job': InsideJob, 'one-slow-box': OneSlowBox, 'nobody-waits': NobodyWaits, 'add-three': AddThree, 'whose-note': WhoseNote, 'stuck-counter': StuckCounter, 'old-answer': OldAnswer, 'memo-alone': MemoAlone, 'who-wakes-up': WhoWakesUp, 'slow-typing': SlowTyping, 'first-visit': FirstVisit, 'silent-change': SilentChange, 'new-every-time': NewEveryTime, 'what-is-new': WhatIsNew, 'in-the-middle': InTheMiddle, 'show-it-now': ShowItNow, 'skip-the-form': SkipTheForm, 'loop-trap': LoopTrap, 'lost-this': LostThis, 'up-the-chain': UpTheChain, 'shared-inside': SharedInside, 'types-are-gone': TypesAreGone, 'does-it-fit': DoesItFit, 'impossible-states': ImpossibleStates, 'freeze-the-page': FreezeThePage, 'guess-the-order': GuessTheOrder, 'wait-together': WaitTogether, 'where-it-lands': WhereItLands, 'harder-order': HarderOrder, 'forgotten-return': ForgottenReturn, 'stale-list': StaleList, 'crash-in-between': CrashInBetween, 'one-bad-message': OneBadMessage, 'wrong-key': WrongKey, 'left-behind': LeftBehind, 'average-lies': AverageLies, 'label-explosion': LabelExplosion, 'wrong-probe': WrongProbe, 'idle-and-full': IdleAndFull, 'catch-the-bug': CatchTheBug, 'count-the-contexts': CountTheContexts, 'turn-the-page': TurnThePage, 'both-save': BothSave, 'first-match': FirstMatch, 'forged-form': ForgedForm, 'wire-the-beans': WireTheBeans, 'shared-bean': SharedBean, 'take-it-away': TakeItAway, 'step-back': StepBack, 'who-wins': WhoWins, 'upgrade-to-three': UpgradeToThree, 'native-or-jvm': NativeOrJvm, 'through-the-proxy': ThroughTheProxy, 'order-the-advice': OrderTheAdvice, 'count-the-queries': CountTheQueries, 'forgot-to-save': ForgotToSave, 'what-survives': WhatSurvives, 'commit-anyway': CommitAnyway, 'send-a-request': SendARequest, 'find-the-pair': FindThePair, 'stretch-window': StretchWindow, 'fewest-coins': FewestCoins, 'guess-the-number': GuessTheNumber, 'race-the-sorts': RaceTheSorts, 'keep-the-order': KeepTheOrder, 'grow-the-data': GrowTheData, 'fill-the-buckets': FillTheBuckets, 'shape-the-tree': ShapeTheTree, 'queue-or-stack': QueueOrStack, 'skip-the-work': SkipTheWork, 'api-or-implementation': ApiOrImplementation, 'how-far': HowFar, 'nearest-wins': NearestWins, 'two-threads': TwoThreads, 'lock-knot': LockKnot, 'fill-the-pool': FillThePool, 'count-together': CountTogether, 'full-queue': FullQueue, 'cut-the-reference': CutTheReference, 'die-young': DieYoung, 'pass-a-copy': PassACopy, 'stale-flag': StaleFlag, 'pick-the-evidence': PickTheEvidence, 'find-the-thread': FindTheThread, 'sort-the-dump': SortTheDump, 'what-prints': WhatPrints, 'leaky-pool': LeakyPool, 'wrong-box': WrongBox, 'which-list-fits': WhichListFits, 'tiny-runner': TinyRunner, 'same-or-equal': SameOrEqual, 'copy-cost': CopyCost, 'pick-collection': PickCollection, 'remove-while-looping': RemoveWhileLooping, 'pass-the-rule': PassTheRule, 'maybe-empty': MaybeEmpty, 'lazy-line': LazyLine, 'open-the-boxes': OpenTheBoxes, 'longer-chain': LongerChain, 'draw-boundaries': DrawBoundaries, 'turn-the-tap': TurnTheTap, 'change-together': ChangeTogether, 'three-clocks': ThreeClocks, 'old-leader': OldLeader, 'claim-jobs': ClaimJobs, 'order-the-saga': OrderTheSaga, 'lost-cart': LostCart, 'press-twice': PressTwice, 'replay-events': ReplayEvents, 'late-view': LateView, 'twice-delivered': TwiceDelivered, 'poison-message': PoisonMessage, 'wait-or-not': WaitOrNot, 'break-the-client': BreakTheClient, 'slow-service': SlowService, 'retry-storm': RetryStorm, 'breaker-switch': BreakerSwitch, 'lost-event': LostEvent, 'cut-the-cable': CutTheCable, 'overlap-copies': OverlapCopies, 'move-the-keys': MoveTheKeys, 'door-check': DoorCheck, 'log-out': LogOut, 'who-can-open': WhoCanOpen, 'one-letter': OneLetter, 'crack-it': CrackIt, 'forge-token': ForgeToken, 'bad-tokens': BadTokens, 'give-access': GiveAccess, 'steal-the-code': StealTheCode, 'wrong-app-token': WrongAppToken, 'one-login': OneLogin, 'two-cashiers': TwoCashiers, 'pull-the-plug': PullThePlug, 'late-copies': LateCopies, 'ask-the-store': AskTheStore, 'shard-key': ShardKey, 'break-the-table': BreakTheTable, 'who-owns-it': WhoOwnsIt, 'dual-write': DualWrite, 'shift-reads': ShiftReads, 'stale-or-slow': StaleOrSlow, 'small-cache': SmallCache, 'stampede': Stampede, 'be-the-model': BeTheModel, 'prompt-workbench': PromptWorkbench, 'outage-sim': OutageSim, 'temperature-lab': TemperatureLab, 'context-tank': ContextTank, 'cost-sim': CostSim, 'spot-bad-answer': SpotTheBadAnswer, 'repair-sim': RepairSim, 'stream-race': StreamRace, 'cache-editor': CacheEditor, 'aws-map-compute': awsMapOf('compute'), 'aws-map-storage': awsMapOf('storage'), 'aws-map-databases': awsMapOf('databases'), 'aws-map-networking': awsMapOf('networking'), 'aws-map-security': awsMapOf('security'), 'aws-map-integration': awsMapOf('integration'), 'aws-map-operations': awsMapOf('operations'), 'aws-map': AwsServiceMap, 'dispatch-lab': DispatchLab, 'overload-lab': OverloadLab, 'stock-attack': StockAttack, 'build-order': BuildOrder, 'class-explosion': ClassExplosion, 'split-the-class': SplitTheClass, 'find-the-switches': FindTheSwitches, 'square-trap': SquareTrap, 'interface-splitter': InterfaceSplitter, 'plug-the-gateway': PlugTheGateway, 'strategy-sort': StrategySort, 'observer-board': ObserverBoard, 'decorator-stack': DecoratorStack, 'proxy-trap': ProxyTrap, 'state-machine': StateMachine, 'you-are-the-tool': YouAreTheTool, 'choose-the-tool': ChooseTheTool, 'round-trips': RoundTrips, 'tool-guard': ToolGuard, 'closed-roads': ClosedRoads, 'long-runs': LongRuns, 'stop-rules': StopRules, 'ask-first': AskFirst, 'pick-the-pattern': PickThePattern,  };

export function DemoFrame({ name }) {
  const Custom = CUSTOM[name];
  if (Custom) return <Custom />;
  return (
    <p className="demo" role="alert">
      Unknown demo “{name}”.
    </p>
  );
}
