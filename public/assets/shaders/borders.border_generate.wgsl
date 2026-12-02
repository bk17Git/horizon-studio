struct BorderParams_std140_0
{
    @align(16) radius_0 : f32,
    @align(4) mode_0 : i32,
    @align(16) borderColor_0 : vec4<f32>,
};

struct EntryPointParams_std140_0
{
    @align(16) params_0 : BorderParams_std140_0,
};

@binding(0) @group(0) var<uniform> entryPointParams_0 : EntryPointParams_std140_0;
@binding(1) @group(0) var entryPointParams_jfa_0 : texture_2d<f32>;

@binding(2) @group(0) var entryPointParams_original_0 : texture_2d<f32>;

@binding(3) @group(0) var entryPointParams_output_0 : texture_storage_2d<rgba8unorm, write>;

@compute
@workgroup_size(16, 16, 1)
fn border_generate(@builtin(global_invocation_id) gid_0 : vec3<u32>)
{
    var gid_1 : vec2<u32> = gid_0.xy;
    var w_0 : u32;
    var h_0 : u32;
    {var dim = textureDimensions((entryPointParams_original_0));((w_0)) = dim.x;((h_0)) = dim.y;};
    var _S1 : bool;
    if((gid_1.x) >= w_0)
    {
        _S1 = true;
    }
    else
    {
        _S1 = (gid_1.y) >= h_0;
    }
    if(_S1)
    {
        return;
    }
    var _S2 : vec3<i32> = vec3<i32>(vec3<u32>(gid_1, u32(0)));
    var _S3 : vec4<f32> = (textureLoad((entryPointParams_jfa_0), ((_S2)).xy, ((_S2)).z));
    var _S4 : vec2<f32> = vec2<f32>(gid_1);
    var dist_0 : f32;
    if((textureLoad((entryPointParams_original_0), ((_S2)).xy, ((_S2)).z).x) >= 0.40000000596046448f)
    {
        var nearest_0 : vec2<f32> = _S3.zw;
        if((nearest_0.x) < 0.0f)
        {
            dist_0 = -1.00000001504746622e+30f;
        }
        else
        {
            dist_0 = - distance(_S4, nearest_0);
        }
    }
    else
    {
        var nearest_1 : vec2<f32> = _S3.xy;
        if((nearest_1.x) < 0.0f)
        {
            dist_0 = 1.00000001504746622e+30f;
        }
        else
        {
            dist_0 = distance(_S4, nearest_1);
        }
    }
    var outerExtent_0 : f32;
    var innerExtent_0 : f32;
    if((entryPointParams_0.params_0.mode_0) == i32(0))
    {
        outerExtent_0 = entryPointParams_0.params_0.radius_0;
        innerExtent_0 = 10.0f;
    }
    else
    {
        if((entryPointParams_0.params_0.mode_0) == i32(1))
        {
            var _S5 : f32 = entryPointParams_0.params_0.radius_0 * 0.5f;
            outerExtent_0 = entryPointParams_0.params_0.radius_0 * 0.5f;
            innerExtent_0 = _S5;
        }
        else
        {
            outerExtent_0 = 0.0f;
            innerExtent_0 = entryPointParams_0.params_0.radius_0;
        }
    }
    var finalAlpha_0 : f32 = entryPointParams_0.params_0.borderColor_0.w * min(clamp(outerExtent_0 - dist_0 + 0.5f, 0.0f, 1.0f), clamp(dist_0 + innerExtent_0 + 0.5f, 0.0f, 1.0f));
    textureStore((entryPointParams_output_0), (gid_1), (vec4<f32>(entryPointParams_0.params_0.borderColor_0.xyz * vec3<f32>(finalAlpha_0), finalAlpha_0)));
    return;
}

